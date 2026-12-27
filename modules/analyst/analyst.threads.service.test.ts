import { analystThreadRepository } from "./analyst.threads.repository";
import {
  analystThreadService,
  buildThreadTitle,
  isValidThreadId,
} from "./analyst.threads.service";

jest.mock("./analyst.threads.repository", () => ({
  analystThreadRepository: {
    listByUser: jest.fn(),
    getByIdForUser: jest.fn(),
    create: jest.fn(),
    updateMessages: jest.fn(),
    deleteByIdForUser: jest.fn(),
  },
}));

const mockedRepo = analystThreadRepository as jest.Mocked<
  typeof analystThreadRepository
>;

const userMessage = (text: string, id = "m1") => ({
  id,
  role: "user" as const,
  parts: [{ type: "text", text }],
});

describe("analyst thread service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("buildThreadTitle", () => {
    it("uses the first user message text and collapses whitespace", () => {
      expect(
        buildThreadTitle([
          userMessage("  Ringkasan   bisnis\nMei 2026  "),
          { ...userMessage("pesan kedua"), id: "m2" },
        ]),
      ).toBe("Ringkasan bisnis Mei 2026");
    });

    it("joins text parts and skips non-text parts", () => {
      expect(
        buildThreadTitle([
          {
            id: "m1",
            role: "user",
            parts: [
              { type: "text", text: "Stok" },
              { type: "file", filename: "foo.csv" },
              { type: "text", text: "menipis" },
            ],
          },
        ]),
      ).toBe("Stok menipis");
    });

    it("truncates long titles to 80 characters with an ellipsis", () => {
      const title = buildThreadTitle([userMessage("a".repeat(120))]);
      expect(title).toHaveLength(80);
      expect(title.endsWith("…")).toBe(true);
    });

    it("falls back to a default title when no user text exists", () => {
      expect(buildThreadTitle([])).toBe("Percakapan baru");
      expect(
        buildThreadTitle([
          {
            id: "m1",
            role: "user",
            parts: [{ type: "file", filename: "only-file.csv" }],
          },
        ]),
      ).toBe("Percakapan baru");
      expect(
        buildThreadTitle([
          {
            id: "m1",
            role: "assistant",
            parts: [{ type: "text", text: "Halo" }],
          },
        ]),
      ).toBe("Percakapan baru");
    });
  });

  it("validates UUID thread ids", () => {
    expect(isValidThreadId("2d3c5e4f-1a2b-4c3d-8e9f-0a1b2c3d4e5f")).toBe(true);
    expect(isValidThreadId("not-a-uuid")).toBe(false);
    expect(isValidThreadId("2d3c5e4f-1a2b-4c3d-8e9f")).toBe(false);
    expect(isValidThreadId("2d3c5e4f-1a2b-4c3d-8e9f-0a1b2c3d4e5g")).toBe(false);
  });

  it("lists threads for the given user only and serializes dates", async () => {
    mockedRepo.listByUser.mockResolvedValueOnce([
      {
        id: "thread-1",
        title: "Omzet Mei",
        createdAt: new Date("2026-12-27T01:00:00.000Z"),
        updatedAt: new Date("2026-12-27T02:00:00.000Z"),
      },
    ]);

    const result = await analystThreadService.listThreads(42);

    expect(mockedRepo.listByUser).toHaveBeenCalledWith(42);
    expect(result).toEqual([
      {
        id: "thread-1",
        title: "Omzet Mei",
        createdAt: "2026-12-27T01:00:00.000Z",
        updatedAt: "2026-12-27T02:00:00.000Z",
      },
    ]);
  });

  it("returns thread details with messages for the owning user", async () => {
    mockedRepo.getByIdForUser.mockResolvedValueOnce({
      id: "thread-1",
      title: "Stok menipis",
      createdAt: new Date("2026-12-27T01:00:00.000Z"),
      updatedAt: new Date("2026-12-27T02:00:00.000Z"),
      messages: [userMessage("Stok menipis?")],
    });

    const result = await analystThreadService.getThread(42, "thread-1");

    expect(mockedRepo.getByIdForUser).toHaveBeenCalledWith("thread-1", 42);
    expect(result).toMatchObject({
      id: "thread-1",
      title: "Stok menipis",
      createdAt: "2026-12-27T01:00:00.000Z",
      updatedAt: "2026-12-27T02:00:00.000Z",
      messages: [userMessage("Stok menipis?")],
    });
  });

  it("returns null when a thread is missing or owned by another user", async () => {
    mockedRepo.getByIdForUser.mockResolvedValueOnce(undefined);

    await expect(
      analystThreadService.getThread(42, "missing"),
    ).resolves.toBeNull();
  });

  it("creates a thread with a title derived from the first message", async () => {
    mockedRepo.create.mockResolvedValueOnce({
      id: "thread-1",
      title: "Ringkasan Mei 2026",
      createdAt: new Date("2026-12-27T01:00:00.000Z"),
      updatedAt: new Date("2026-12-27T01:00:00.000Z"),
    });

    const messages = [userMessage("Ringkasan Mei 2026")];
    const result = await analystThreadService.createThread(42, messages);

    expect(mockedRepo.create).toHaveBeenCalledWith({
      userId: 42,
      title: "Ringkasan Mei 2026",
      messages,
    });
    expect(result).toEqual({
      id: "thread-1",
      title: "Ringkasan Mei 2026",
      createdAt: "2026-12-27T01:00:00.000Z",
      updatedAt: "2026-12-27T01:00:00.000Z",
    });
  });

  it("saves messages to an owned thread and reports missing threads", async () => {
    const messages = [userMessage("Halo")];
    mockedRepo.updateMessages.mockResolvedValueOnce({
      id: "thread-1",
      title: "Halo",
      createdAt: new Date("2026-12-27T01:00:00.000Z"),
      updatedAt: new Date("2026-12-27T02:00:00.000Z"),
    });

    const saved = await analystThreadService.saveThread(
      42,
      "thread-1",
      messages,
    );

    expect(mockedRepo.updateMessages).toHaveBeenCalledWith(
      "thread-1",
      42,
      messages,
    );
    expect(saved?.updatedAt).toBe("2026-12-27T02:00:00.000Z");

    mockedRepo.updateMessages.mockResolvedValueOnce(undefined);
    await expect(
      analystThreadService.saveThread(42, "missing", messages),
    ).resolves.toBeNull();
  });

  it("deletes only threads owned by the user", async () => {
    mockedRepo.deleteByIdForUser.mockResolvedValueOnce({ id: "thread-1" });
    await expect(
      analystThreadService.deleteThread(42, "thread-1"),
    ).resolves.toBe(true);
    expect(mockedRepo.deleteByIdForUser).toHaveBeenCalledWith("thread-1", 42);

    mockedRepo.deleteByIdForUser.mockResolvedValueOnce(undefined);
    await expect(
      analystThreadService.deleteThread(42, "missing"),
    ).resolves.toBe(false);
  });
});
