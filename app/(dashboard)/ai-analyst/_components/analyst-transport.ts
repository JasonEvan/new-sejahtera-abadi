import { AssistantChatTransport } from "@assistant-ui/ai-sdk";

const ERROR_MESSAGE_BY_STATUS: Record<number, string> = {
  400: "Permintaan tidak dapat diproses. Coba mulai percakapan baru.",
  401: "Sesi Anda telah berakhir. Silakan login kembali.",
  403: "Anda tidak memiliki izin untuk menggunakan fitur ini.",
  413: "Pesan terlalu panjang. Coba persingkat pertanyaan Anda.",
  429: "Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.",
  503: "AI Analyst belum dikonfigurasi. Hubungi administrator.",
};

export function createAnalystTransport() {
  return new AssistantChatTransport({
    api: "/api/ai-analyst/chat",
    fetch: async (input, init) => {
      const response = await fetch(input, init);
      if (response.ok) return response;

      const message =
        ERROR_MESSAGE_BY_STATUS[response.status] ??
        (response.status >= 500
          ? "AI Analyst sedang mengalami gangguan. Silakan coba lagi."
          : "AI Analyst gagal memproses permintaan. Silakan coba lagi.");

      throw new Error(message);
    },
  });
}
