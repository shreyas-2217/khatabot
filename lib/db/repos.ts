import type { Sql } from "@/lib/db/client";
import { buildCreditBook } from "@/lib/db/credit-book";
import { mapDraft, mapEntry, mapInsight, mapShop } from "@/lib/db/mappers";
import type {
  ConfirmResult,
  CreditBalance,
  CreditBookRow,
  DayPoint,
  DayStats,
  Entry,
  EntryFilters,
  EntryInsertInput,
  EntrySource,
  ItemPriceWeek,
  Language,
  OnboardingStep,
  ParsedPayload,
  PartyTransaction,
  PendingDraft,
  Shop,
  StoredInsight,
  TopItem,
  UpdateKind,
} from "@/lib/db/types";

export interface Repos {
  shops: {
    ensure(chatId: string): Promise<Shop>;
    byChatId(chatId: string): Promise<Shop | null>;
    byId(id: string): Promise<Shop | null>;
    setLanguage(id: string, language: Language): Promise<void>;
    setName(id: string, name: string): Promise<void>;
    setOnboardingStep(id: string, step: OnboardingStep): Promise<void>;
    listReady(): Promise<Shop[]>;
  };
  drafts: {
    openByShop(shopId: string): Promise<PendingDraft | null>;
    byId(id: string): Promise<PendingDraft | null>;
    create(input: {
      shopId: string;
      parsed: ParsedPayload;
      transcript: string | null;
      source: EntrySource;
      status: "pending" | "clarifying";
      question: string | null;
      attempts: number;
      expiresAt: Date;
    }): Promise<PendingDraft>;
    setClarifying(input: {
      draftId: string;
      shopId: string;
      parsed: ParsedPayload;
      transcript: string | null;
      question: string;
      attempts: number;
      expiresAt: Date;
    }): Promise<void>;
    setPending(input: {
      draftId: string;
      shopId: string;
      parsed: ParsedPayload;
      transcript: string | null;
      expiresAt: Date;
    }): Promise<void>;
    close(input: { draftId: string; shopId: string; status: "cancelled" | "expired" }): Promise<void>;
    confirm(input: { draftId: string; shopId: string; now: Date }): Promise<ConfirmResult>;
    expireStale(now: Date): Promise<number>;
  };
  entries: {
    batch(shopId: string, batchId: string): Promise<Entry[]>;
    latestBatchSince(shopId: string, since: Date): Promise<{ batchId: string; entries: Entry[] } | null>;
    deleteBatch(shopId: string, batchId: string): Promise<number>;
    dayStats(shopId: string, day: string): Promise<DayStats>;
    daySeries(shopId: string, from: string, to: string): Promise<DayPoint[]>;
    topItems(shopId: string, from: string, to: string, limit: number): Promise<TopItem[]>;
    creditBalances(shopId: string): Promise<CreditBalance[]>;
    creditBook(shopId: string, now: Date): Promise<CreditBookRow[]>;
    weeklyItemPrices(shopId: string, from: string): Promise<ItemPriceWeek[]>;
    recent(shopId: string, limit: number): Promise<Entry[]>;
    range(shopId: string, from: string, to: string): Promise<Entry[]>;
    list(shopId: string, filters: EntryFilters): Promise<Entry[]>;
    insert(input: EntryInsertInput): Promise<Entry>;
    partyTransactions(shopId: string, partyName: string): Promise<PartyTransaction[]>;
  };
  updates: {
    claim(updateId: string, chatId: string | null, kind: UpdateKind): Promise<boolean>;
    countParsedSince(chatId: string, since: Date): Promise<number>;
    deleteOlderThan(days: number): Promise<number>;
  };
  summaries: {
    claim(shopId: string, date: string): Promise<boolean>;
    release(shopId: string, date: string): Promise<void>;
  };
  insights: {
    /** Claims the (shop, week) slot; adopts a crashed run's undigested row. */
    claim(shopId: string, weekStart: string): Promise<{ id: string } | null>;
    persist(id: string, digest: string, keyNumbers: Record<string, unknown>): Promise<void>;
    release(shopId: string, weekStart: string): Promise<void>;
    latest(shopId: string, beforeWeekStart: string): Promise<StoredInsight | null>;
    byWeek(shopId: string, weekStart: string): Promise<StoredInsight | null>;
  };
  ping(): Promise<void>;
}

export function createRepos(sql: Sql): Repos {
  return {
    shops: {
      async ensure(chatId) {
        const rows = await sql`
          insert into shops (telegram_chat_id)
          values (${chatId})
          on conflict (telegram_chat_id)
          do update set telegram_chat_id = excluded.telegram_chat_id
          returning *
        `;
        return mapShop(rows[0]);
      },
      async byChatId(chatId) {
        const rows = await sql`select * from shops where telegram_chat_id = ${chatId} limit 1`;
        return rows[0] ? mapShop(rows[0]) : null;
      },
      async byId(id) {
        const rows = await sql`select * from shops where id = ${id} limit 1`;
        return rows[0] ? mapShop(rows[0]) : null;
      },
      async setLanguage(id, language) {
        await sql`update shops set language = ${language} where id = ${id}`;
      },
      async setName(id, name) {
        await sql`update shops set name = ${name} where id = ${id}`;
      },
      async setOnboardingStep(id, step) {
        await sql`update shops set onboarding_step = ${step} where id = ${id}`;
      },
      async listReady() {
        const rows = await sql`select * from shops where onboarding_step = 'ready' order by created_at asc`;
        return rows.map(mapShop);
      },
    },
    drafts: {
      async openByShop(shopId) {
        const rows = await sql`
          select * from pending_entries
          where shop_id = ${shopId} and status in ('clarifying', 'pending')
          order by created_at desc
          limit 1
        `;
        return rows[0] ? mapDraft(rows[0]) : null;
      },
      async byId(id) {
        const rows = await sql`select * from pending_entries where id = ${id} limit 1`;
        return rows[0] ? mapDraft(rows[0]) : null;
      },
      async create(input) {
        const rows = await sql`
          insert into pending_entries
            (shop_id, parsed_json, transcript, source, status, clarification_question, clarification_attempts, expires_at)
          values
            (${input.shopId}, ${JSON.stringify(input.parsed)}::jsonb, ${input.transcript}, ${input.source},
             ${input.status}, ${input.question}, ${input.attempts}, ${input.expiresAt})
          returning *
        `;
        return mapDraft(rows[0]);
      },
      async setClarifying(input) {
        await sql`
          update pending_entries set
            parsed_json = ${JSON.stringify(input.parsed)}::jsonb,
            transcript = ${input.transcript},
            status = 'clarifying',
            clarification_question = ${input.question},
            clarification_attempts = ${input.attempts},
            expires_at = ${input.expiresAt}
          where id = ${input.draftId} and shop_id = ${input.shopId}
        `;
      },
      async setPending(input) {
        await sql`
          update pending_entries set
            parsed_json = ${JSON.stringify(input.parsed)}::jsonb,
            transcript = ${input.transcript},
            status = 'pending',
            clarification_question = null,
            expires_at = ${input.expiresAt}
          where id = ${input.draftId} and shop_id = ${input.shopId}
        `;
      },
      async close(input) {
        await sql`
          update pending_entries set status = ${input.status}, transcript = null
          where id = ${input.draftId} and shop_id = ${input.shopId}
        `;
      },
      async confirm(input) {
        return sql.begin(async (tx) => {
          const rows = await tx`
            select * from pending_entries
            where id = ${input.draftId} and shop_id = ${input.shopId}
            for update
          `;
          if (!rows[0]) return { status: "not_found" } satisfies ConfirmResult;
          const draft = mapDraft(rows[0]);
          if (draft.status === "saved") return { status: "already_saved" } satisfies ConfirmResult;
          if (draft.status === "cancelled") return { status: "cancelled" } satisfies ConfirmResult;
          if (draft.status === "expired" || draft.expiresAt.getTime() <= input.now.getTime()) {
            return { status: "expired" } satisfies ConfirmResult;
          }
          if (draft.status !== "pending") return { status: "not_found" } satisfies ConfirmResult;

          const inserted: Entry[] = [];
          for (const entry of draft.parsedJson.entries) {
            if (entry.amount == null) continue;
            const entryRows = await tx`
              insert into entries
                (shop_id, batch_id, type, item, quantity, amount, party_name, note, source)
              values
                (${input.shopId}, ${draft.id}, ${entry.type}, ${entry.item}, ${entry.quantity},
                 ${entry.amount}, ${entry.party_name}, ${entry.note}, ${draft.source})
              returning *
            `;
            inserted.push(mapEntry(entryRows[0]));
          }

          await tx`
            update pending_entries set status = 'saved', transcript = null where id = ${draft.id}
          `;
          return { status: "saved", entries: inserted } satisfies ConfirmResult;
        });
      },
      async expireStale(now) {
        const rows = await sql`
          update pending_entries
          set status = 'expired', transcript = null
          where status in ('clarifying', 'pending') and expires_at <= ${now}
          returning id
        `;
        return rows.length;
      },
    },
    entries: {
      async batch(shopId, batchId) {
        const rows = await sql`
          select * from entries where shop_id = ${shopId} and batch_id = ${batchId} order by created_at asc
        `;
        return rows.map(mapEntry);
      },
      async latestBatchSince(shopId, since) {
        const rows = await sql`
          select * from entries
          where shop_id = ${shopId} and created_at >= ${since}
          order by created_at desc
        `;
        if (!rows[0]) return null;
        const batchId = String(rows[0].batch_id);
        return {
          batchId,
          entries: rows.filter((row) => String(row.batch_id) === batchId).map(mapEntry),
        };
      },
      async deleteBatch(shopId, batchId) {
        const rows = await sql`
          delete from entries where shop_id = ${shopId} and batch_id = ${batchId} returning id
        `;
        return rows.length;
      },
      async dayStats(shopId, day) {
        const rows = await sql`
          select
            coalesce(sum(amount) filter (where type = 'sale'), 0) as sales,
            coalesce(sum(amount) filter (where type = 'expense'), 0) as expenses,
            count(*) as entry_count,
            coalesce(sum(amount) filter (where type = 'credit_given'), 0) as credit_given,
            coalesce(sum(amount) filter (where type = 'credit_received'), 0) as credit_received,
            (
              select coalesce(sum(amount), 0) from entries
              where shop_id = ${shopId} and type = 'credit_given'
            ) - (
              select coalesce(sum(amount), 0) from entries
              where shop_id = ${shopId} and type = 'credit_received'
            ) as outstanding
          from entries
          where shop_id = ${shopId}
            and (created_at at time zone 'Asia/Kolkata')::date = ${day}::date
        `;
        const row = rows[0] ?? {};
        const sales = Number(row.sales ?? 0);
        const expenses = Number(row.expenses ?? 0);
        return {
          sales,
          expenses,
          profit: sales - expenses,
          entryCount: Number(row.entry_count ?? 0),
          creditGiven: Number(row.credit_given ?? 0),
          creditReceived: Number(row.credit_received ?? 0),
          outstanding: Number(row.outstanding ?? 0),
        };
      },
      async daySeries(shopId, from, to) {
        const rows = await sql`
          with days as (
            select generate_series(${from}::date, ${to}::date, interval '1 day')::date as day
          ),
          aggregated as (
            select
              (created_at at time zone 'Asia/Kolkata')::date as day,
              coalesce(sum(amount) filter (where type = 'sale'), 0) as sales,
              coalesce(sum(amount) filter (where type = 'expense'), 0) as expenses,
              coalesce(sum(amount) filter (where type = 'credit_given'), 0) as credit_given,
              coalesce(sum(amount) filter (where type = 'credit_received'), 0) as credit_received
            from entries
            where shop_id = ${shopId}
              and (created_at at time zone 'Asia/Kolkata')::date between ${from}::date and ${to}::date
            group by 1
          )
          select
            to_char(days.day, 'YYYY-MM-DD') as date,
            coalesce(aggregated.sales, 0) as sales,
            coalesce(aggregated.expenses, 0) as expenses,
            coalesce(aggregated.credit_given, 0) as credit_given,
            coalesce(aggregated.credit_received, 0) as credit_received
          from days
          left join aggregated using (day)
          order by days.day asc
        `;
        return rows.map((row) => {
          const sales = Number(row.sales ?? 0);
          const expenses = Number(row.expenses ?? 0);
          return {
            date: String(row.date),
            sales,
            expenses,
            profit: sales - expenses,
            creditGiven: Number(row.credit_given ?? 0),
            creditReceived: Number(row.credit_received ?? 0),
          };
        });
      },
      async topItems(shopId, from, to, limit) {
        const rows = await sql`
          select
            min(item) as item,
            coalesce(sum(amount), 0) as revenue,
            coalesce(sum(quantity), 0) as quantity
          from entries
          where shop_id = ${shopId}
            and type = 'sale'
            and item is not null
            and (created_at at time zone 'Asia/Kolkata')::date between ${from}::date and ${to}::date
          group by lower(item)
          order by revenue desc
          limit ${limit}
        `;
        return rows.map((row) => ({
          item: String(row.item),
          revenue: Number(row.revenue ?? 0),
          quantity: Number(row.quantity ?? 0),
        }));
      },
      async creditBalances(shopId) {
        const rows = await sql`
          select
            min(party_name) as party_name,
            sum(case when type = 'credit_given' then amount else -amount end) as balance
          from entries
          where shop_id = ${shopId}
            and type in ('credit_given', 'credit_received')
            and party_name is not null
          group by lower(party_name)
          having sum(case when type = 'credit_given' then amount else -amount end) > 0
          order by balance desc
        `;
        return rows.map((row) => ({
          partyName: String(row.party_name),
          balance: Number(row.balance ?? 0),
        }));
      },
      async creditBook(shopId, now) {
        const rows = await sql`
          select party_name, type, amount, created_at
          from entries
          where shop_id = ${shopId}
            and type in ('credit_given', 'credit_received')
            and party_name is not null
          order by created_at asc
        `;
        return buildCreditBook(
          rows.map((row) => ({
            partyName: String(row.party_name),
            type: String(row.type) as "credit_given" | "credit_received",
            amount: Number(row.amount),
            createdAt: new Date(row.created_at as string),
          })),
          now,
        );
      },
      async weeklyItemPrices(shopId, from) {
        // date_trunc('week') starts on Monday, matching the insight week start.
        const rows = await sql`
          select
            min(item) as item,
            date_trunc('week', (created_at at time zone 'Asia/Kolkata'))::date as week_start,
            sum(amount) / nullif(sum(quantity), 0) as avg_price
          from entries
          where shop_id = ${shopId}
            and type = 'sale'
            and item is not null
            and quantity is not null
            and (created_at at time zone 'Asia/Kolkata')::date >= ${from}::date
          group by lower(item), week_start
          order by week_start asc
        `;
        return rows.map((row) => ({
          item: String(row.item),
          weekStart:
            row.week_start instanceof Date
              ? row.week_start.toISOString().slice(0, 10)
              : String(row.week_start).slice(0, 10),
          avgPrice: Number(row.avg_price ?? 0),
        }));
      },
      async recent(shopId, limit) {
        const rows = await sql`
          select * from entries where shop_id = ${shopId} order by created_at desc limit ${limit}
        `;
        return rows.map(mapEntry);
      },
      async range(shopId, from, to) {
        const rows = await sql`
          select * from entries
          where shop_id = ${shopId}
            and (created_at at time zone 'Asia/Kolkata')::date between ${from}::date and ${to}::date
          order by created_at asc
        `;
        return rows.map(mapEntry);
      },
      async list(shopId, filters) {
        const type = filters.type ?? null;
        const rows = await sql`
          select * from entries
          where shop_id = ${shopId}
            and (created_at at time zone 'Asia/Kolkata')::date between ${filters.from}::date and ${filters.to}::date
            and (${type}::text is null or type = ${type})
          order by created_at desc
          limit ${filters.limit ?? 50}
        `;
        return rows.map(mapEntry);
      },
      async insert(input) {
        const rows = await sql`
          insert into entries
            (shop_id, batch_id, type, item, quantity, amount, party_name, note, source)
          values
            (${input.shopId}, ${crypto.randomUUID()}, ${input.type}, ${input.item}, ${input.quantity},
             ${input.amount}, ${input.partyName}, ${input.note}, ${input.source ?? "text"})
          returning *
        `;
        return mapEntry(rows[0]);
      },
      async partyTransactions(shopId, partyName) {
        const rows = await sql`
          select type, amount, note, created_at
          from entries
          where shop_id = ${shopId}
            and type in ('credit_given', 'credit_received')
            and lower(party_name) = lower(${partyName})
          order by created_at asc
        `;
        return rows.map((row) => ({
          type: String(row.type) as "credit_given" | "credit_received",
          amount: Number(row.amount),
          note: row.note ? String(row.note) : null,
          createdAt: new Date(row.created_at as string),
        }));
      },
    },
    updates: {
      async claim(updateId, chatId, kind) {
        const rows = await sql`
          insert into processed_updates (update_id, chat_id, kind)
          values (${updateId}, ${chatId}, ${kind})
          on conflict (update_id) do nothing
          returning update_id
        `;
        return rows.length > 0;
      },
      async countParsedSince(chatId, since) {
        const rows = await sql`
          select count(*) as count from processed_updates
          where chat_id = ${chatId} and kind in ('text', 'voice') and created_at >= ${since}
        `;
        return Number(rows[0]?.count ?? 0);
      },
      async deleteOlderThan(days) {
        const rows = await sql`
          delete from processed_updates
          where created_at < now() - (${days}::int * interval '1 day')
          returning update_id
        `;
        return rows.length;
      },
    },
    summaries: {
      async claim(shopId, date) {
        const rows = await sql`
          insert into summary_runs (shop_id, summary_date)
          values (${shopId}, ${date}::date)
          on conflict (shop_id, summary_date) do nothing
          returning id
        `;
        return rows.length > 0;
      },
      async release(shopId, date) {
        await sql`delete from summary_runs where shop_id = ${shopId} and summary_date = ${date}::date`;
      },
    },
    insights: {
      async claim(shopId, weekStart) {
        const inserted = await sql`
          insert into insights (shop_id, week_start)
          values (${shopId}, ${weekStart}::date)
          on conflict (shop_id, week_start) do nothing
          returning id
        `;
        if (inserted[0]) return { id: String(inserted[0].id) };
        // Adopt a claim left by a crashed run: the row exists but has no digest.
        const rows = await sql`
          select id, digest from insights
          where shop_id = ${shopId} and week_start = ${weekStart}::date
          limit 1
        `;
        if (rows[0] && rows[0].digest == null) return { id: String(rows[0].id) };
        return null;
      },
      async persist(id, digest, keyNumbers) {
        await sql`
          update insights set digest = ${digest}, key_numbers = ${JSON.stringify(keyNumbers)}::jsonb
          where id = ${id}
        `;
      },
      async release(shopId, weekStart) {
        await sql`delete from insights where shop_id = ${shopId} and week_start = ${weekStart}::date`;
      },
      async latest(shopId, beforeWeekStart) {
        const rows = await sql`
          select * from insights
          where shop_id = ${shopId} and week_start < ${beforeWeekStart}::date and digest is not null
          order by week_start desc
          limit 1
        `;
        return rows[0] ? mapInsight(rows[0]) : null;
      },
      async byWeek(shopId, weekStart) {
        const rows = await sql`
          select * from insights
          where shop_id = ${shopId} and week_start = ${weekStart}::date
          limit 1
        `;
        return rows[0] ? mapInsight(rows[0]) : null;
      },
    },
    async ping() {
      await sql`select 1`;
    },
  };
}
