import { describe, expect, it } from "vitest";
import { formatKb, parseProcesses, treeKb, watchMemory } from "./process-memory.mjs";

// The hook (1) started npm (2), which started Vitest (3), which started Chrome (4) in a group of
// its own and a worker (5); 9 is some other program.
const PS = `
    1     0   50000
    2     1   60000
    3     2  400000
    4     3 2000000
    5     3  300000
    9     0  999999
`;

describe("parseProcesses", () => {
  it("reads each process's parent and memory, skipping lines it can't read", () => {
    const processes = parseProcesses(`${PS}\n  not a process\n`);
    expect(processes.size).toBe(6);
    expect(processes.get(4)).toEqual({ ppid: 3, rss: 2_000_000 });
  });
});

describe("treeKb", () => {
  const processes = parseProcesses(PS);

  it("counts a process and everything under it, Chrome included, and nothing else", () => {
    expect(treeKb(processes, 2)).toBe(60_000 + 400_000 + 2_000_000 + 300_000);
    expect(treeKb(processes, 1)).toBe(50_000 + 60_000 + 400_000 + 2_000_000 + 300_000);
  });

  it("counts nothing for a process that has ended", () => {
    expect(treeKb(processes, 42)).toBe(0);
  });
});

describe("formatKb", () => {
  it("gives MB under a gigabyte and GB with one decimal from there", () => {
    expect(formatKb(512 * 1024)).toBe("512 MB");
    expect(formatKb(6.44 * 1024 * 1024)).toBe("6.4 GB");
  });
});

describe("watchMemory", () => {
  it("keeps each tracked tree's peak and the whole tree's", async () => {
    const samples = [PS, PS.replace("2000000", "500000")];
    const memory = watchMemory(1, { intervalMs: 60_000, list: async () => parseProcesses(samples.shift() ?? "") });
    const vitest = { kb: 0 };
    memory.track(3, vitest);
    await memory.sample();
    await memory.sample();
    memory.untrack(3);
    expect(vitest.kb).toBe(400_000 + 2_000_000 + 300_000);
    expect(memory.stop()).toBe(50_000 + 60_000 + 400_000 + 2_000_000 + 300_000);
  });
});
