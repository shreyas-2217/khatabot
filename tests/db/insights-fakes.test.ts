import { describe, expect, it } from "vitest";
import { createFakeRepos, makeShop } from "../helpers/fakes";

describe("fake insights repo", () => {
  it("claims a week once, then refuses a second claim after persist", async () => {
    const repos = createFakeRepos();
    const shop = makeShop();

    const first = await repos.insights.claim(shop.id, "2026-11-30");
    expect(first).not.toBeNull();

    await repos.insights.persist(first!.id, "Sales down 12% vs last week.", { sales: 1200 });
    const second = await repos.insights.claim(shop.id, "2026-11-30");
    expect(second).toBeNull();
  });

  it("adopts an undigested row left by a crashed run", async () => {
    const repos = createFakeRepos();
    const shop = makeShop();

    const first = await repos.insights.claim(shop.id, "2026-11-30");
    expect(first).not.toBeNull();
    // No persist: simulates a crash after claiming.
    const retry = await repos.insights.claim(shop.id, "2026-11-30");
    expect(retry).not.toBeNull();
    expect(retry!.id).toBe(first!.id);
  });

  it("releases the claim so the week can run again", async () => {
    const repos = createFakeRepos();
    const shop = makeShop();

    const first = await repos.insights.claim(shop.id, "2026-11-30");
    await repos.insights.release(shop.id, "2026-11-30");
    const again = await repos.insights.claim(shop.id, "2026-11-30");
    expect(first).not.toBeNull();
    expect(again).not.toBeNull();
    expect(again!.id).not.toBe(first!.id);
  });

  it("latest returns the most recent digested insight before the week", async () => {
    const repos = createFakeRepos();
    const shop = makeShop();

    const older = await repos.insights.claim(shop.id, "2026-11-16");
    await repos.insights.persist(older!.id, "Older week digest.", { sales: 100 });
    const newer = await repos.insights.claim(shop.id, "2026-11-23");
    await repos.insights.persist(newer!.id, "Newer week digest.", { sales: 200 });

    const latest = await repos.insights.latest(shop.id, "2026-11-30");
    expect(latest).not.toBeNull();
    expect(latest!.weekStart).toBe("2026-11-23");
    expect(latest!.digest).toBe("Newer week digest.");
  });

  it("latest skips undigested rows and returns null when nothing exists", async () => {
    const repos = createFakeRepos();
    const shop = makeShop();

    expect(await repos.insights.latest(shop.id, "2026-11-30")).toBeNull();

    await repos.insights.claim(shop.id, "2026-11-23"); // never persisted
    expect(await repos.insights.latest(shop.id, "2026-11-30")).toBeNull();
  });

  it("keeps shops isolated", async () => {
    const repos = createFakeRepos();
    const a = makeShop({ id: "shop-a" });
    const b = makeShop({ id: "shop-b" });

    const claim = await repos.insights.claim(a.id, "2026-11-30");
    expect(await repos.insights.claim(b.id, "2026-11-30")).not.toBeNull();
    expect(repos.state.insights).toHaveLength(2);
    expect(claim).not.toBeNull();
  });
});
