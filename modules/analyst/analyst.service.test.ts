import { AppError } from "@/lib/errors";
import { reportService } from "@/modules/report/report.service";
import { analystRepository } from "./analyst.repository";
import { analystService } from "./analyst.service";

jest.mock("./analyst.repository", () => ({
  analystRepository: {
    getSalesOverview: jest.fn(),
    getSalesByClient: jest.fn(),
    getSalesByStock: jest.fn(),
    getSalesBySalesperson: jest.fn(),
    findClientsByName: jest.fn(),
    findStocksByName: jest.fn(),
    getStockLevels: jest.fn(),
    getPurchaseOverview: jest.fn(),
    getPurchasesByClient: jest.fn(),
    getPurchasesByStock: jest.fn(),
    getSalesReturnsOverview: jest.fn(),
    getSalesReturnsByClient: jest.fn(),
    getSalesReturnsByStock: jest.fn(),
    getPurchaseReturnsOverview: jest.fn(),
    getPurchaseReturnsByClient: jest.fn(),
    getPurchaseReturnsByStock: jest.fn(),
    findClientSummariesByName: jest.fn(),
  },
}));

jest.mock("@/modules/report/report.service", () => ({
  reportService: {
    getProfits: jest.fn(),
    getAllReceivables: jest.fn(),
    getReceivablesByClient: jest.fn(),
    getAllPayables: jest.fn(),
    getPayablesByClient: jest.fn(),
    getInventoryLedgers: jest.fn(),
    getAssetValues: jest.fn(),
  },
}));

const mockedRepo = analystRepository as jest.Mocked<typeof analystRepository>;
const mockedReport = reportService as jest.Mocked<typeof reportService>;

describe("analyst service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("getBusinessOverview", () => {
    it("resolves the period, maps metrics, and rounds average invoice value", async () => {
      mockedRepo.getSalesOverview.mockResolvedValueOnce({
        invoiceCount: 3,
        invoicedAmount: 1000,
        outstandingBalance: 200,
        grossProfit: 300,
        paymentsReceived: 400,
        salesReturnCount: 1,
      });

      const result = await analystService.getBusinessOverview(
        { from: "2026-12-01", to: "2026-12-31" },
        "Asia/Jakarta",
      );

      expect(mockedRepo.getSalesOverview).toHaveBeenCalledTimes(1);
      const [fromDate, toDate] = mockedRepo.getSalesOverview.mock.calls[0];
      expect(fromDate.toISOString()).toBe("2026-11-30T17:00:00.000Z");
      expect(toDate.toISOString()).toBe("2026-12-31T16:59:59.999Z");
      expect(result).toMatchObject({
        period: {
          from: "2026-12-01",
          to: "2026-12-31",
          timezone: "Asia/Jakarta",
        },
        invoicedAmount: 1000,
        invoiceCount: 3,
        averageInvoiceValue: 333,
        grossProfit: 300,
        paymentsReceived: 400,
        outstandingBalance: 200,
        salesReturnCount: 1,
      });
    });

    it("returns zero average when there are no invoices", async () => {
      mockedRepo.getSalesOverview.mockResolvedValueOnce({
        invoiceCount: 0,
        invoicedAmount: 0,
        outstandingBalance: 0,
        grossProfit: 0,
        paymentsReceived: 0,
        salesReturnCount: 0,
      });

      const result = await analystService.getBusinessOverview({});
      expect(result.averageInvoiceValue).toBe(0);
    });
  });

  describe("getSalesReport", () => {
    it("fetches one extra row to detect truncation for client grouping", async () => {
      mockedRepo.getSalesByClient.mockResolvedValueOnce([
        {
          clientName: "A",
          clientCity: "Jakarta",
          invoiceCount: 2,
          invoicedAmount: 300,
          outstandingBalance: 100,
        },
        {
          clientName: "B",
          clientCity: "Bandung",
          invoiceCount: 1,
          invoicedAmount: 200,
          outstandingBalance: 0,
        },
        {
          clientName: "C",
          clientCity: "Surabaya",
          invoiceCount: 1,
          invoicedAmount: 100,
          outstandingBalance: 0,
        },
      ]);

      const result = await analystService.getSalesReport({
        groupBy: "client",
        from: "2026-12-01",
        to: "2026-12-31",
        limit: 2,
      });

      expect(mockedRepo.getSalesByClient).toHaveBeenCalledWith(
        expect.any(Date),
        expect.any(Date),
        3,
      );
      expect(result.rows).toHaveLength(2);
      expect(result.truncated).toBe(true);
      expect(result.groupBy).toBe("client");
      expect(result.basis).toContain("nilai faktur");
    });

    it("routes stock and salesperson groupings to their repositories", async () => {
      mockedRepo.getSalesByStock.mockResolvedValueOnce([]);
      mockedRepo.getSalesBySalesperson.mockResolvedValueOnce([]);

      const stockResult = await analystService.getSalesReport({
        groupBy: "stock",
      });
      const salesResult = await analystService.getSalesReport({
        groupBy: "salesperson",
      });

      expect(mockedRepo.getSalesByStock).toHaveBeenCalledWith(
        expect.any(Date),
        expect.any(Date),
        21,
      );
      expect(mockedRepo.getSalesBySalesperson).toHaveBeenCalledWith(
        expect.any(Date),
        expect.any(Date),
        21,
      );
      expect(stockResult.truncated).toBe(false);
      expect(salesResult.basis).toContain("salesperson");
    });

    it("rejects an unsupported groupBy", async () => {
      await expect(
        analystService.getSalesReport({
          groupBy: "unknown" as never,
        }),
      ).rejects.toBeInstanceOf(AppError);
    });
  });

  describe("getProfitReport", () => {
    it("parses grouped profit rows into totals, salesperson breakdown, and top invoices", async () => {
      mockedReport.getProfits.mockResolvedValueOnce([
        {
          invoice_number: "Sari",
          invoice_date: "",
          client_name: "",
          client_city: "",
          invoice_value: null,
          invoice_profit: null,
        },
        {
          row_number: 1,
          invoice_number: "SJ-2",
          invoice_date: "02/12/2026",
          client_name: "B",
          client_city: "Bandung",
          invoice_value: 200,
          invoice_profit: 50,
        },
        {
          row_number: 2,
          invoice_number: "SJ-1",
          invoice_date: "01/12/2026",
          client_name: "A",
          client_city: "Jakarta",
          invoice_value: 100,
          invoice_profit: 70,
        },
        {
          invoice_number: "TOTAL",
          invoice_date: "",
          client_name: "",
          client_city: "",
          invoice_value: 300,
          invoice_profit: 120,
        },
        {
          invoice_number: "",
          invoice_date: "",
          client_name: "",
          client_city: "",
          invoice_value: null,
          invoice_profit: null,
        },
        {
          invoice_number: "Budi",
          invoice_date: "",
          client_name: "",
          client_city: "",
          invoice_value: null,
          invoice_profit: null,
        },
        {
          row_number: 1,
          invoice_number: "SJ-3",
          invoice_date: "03/12/2026",
          client_name: "C",
          client_city: null,
          invoice_value: 500,
          invoice_profit: 100,
        },
        {
          invoice_number: "TOTAL",
          invoice_date: "",
          client_name: "",
          client_city: "",
          invoice_value: 500,
          invoice_profit: 100,
        },
        {
          invoice_number: "",
          invoice_date: "GRAND TOTAL",
          client_name: "",
          client_city: "",
          invoice_value: 800,
          invoice_profit: 220,
        },
      ]);

      const result = await analystService.getProfitReport({
        month: 12,
        year: 2026,
        limit: 2,
      });

      expect(mockedReport.getProfits).toHaveBeenCalledWith(12, 2026);
      expect(result.summary).toEqual({
        invoiceCount: 3,
        totalInvoiceValue: 800,
        totalProfit: 220,
      });
      expect(result.bySalesperson).toEqual([
        {
          name: "Sari",
          invoiceCount: 2,
          invoiceValue: 300,
          profit: 120,
        },
        {
          name: "Budi",
          invoiceCount: 1,
          invoiceValue: 500,
          profit: 100,
        },
      ]);
      expect(result.topInvoices.map((invoice) => invoice.invoiceNumber)).toEqual(
        ["SJ-3", "SJ-1"],
      );
      expect(result.truncated).toBe(true);
    });
  });

  describe("receivables and payables", () => {
    it("summarizes outstanding receivables per client and filters paid ones", async () => {
      mockedReport.getAllReceivables.mockResolvedValueOnce([
        {
          name: "A",
          invoice_value: 100,
          paid_amount: 50,
          balance_due: 50,
        },
        {
          name: "B",
          invoice_value: 200,
          paid_amount: 200,
          balance_due: 0,
        },
        {
          name: "C",
          invoice_value: 300,
          paid_amount: 200,
          balance_due: 100,
        },
        {
          name: "TOTAL",
          invoice_value: 600,
          paid_amount: 450,
          balance_due: 150,
        },
      ]);

      const result = await analystService.getReceivables({ limit: 1 });

      expect(result).toMatchObject({
        includesPaid: false,
        summary: {
          clientCount: 2,
          totalInvoiceValue: 400,
          totalPaidAmount: 250,
          outstandingBalance: 150,
        },
        truncated: true,
        limit: 1,
      });
      expect(result.rows).toHaveLength(1);
      expect(result.rows?.[0]).toMatchObject({ name: "C", balanceDue: 100 });
    });

    it("groups multi-payment client invoices without duplicating invoice values", async () => {
      mockedRepo.findClientsByName.mockResolvedValueOnce([
        { id: 7, name: "C", city: "Bandung" },
      ]);
      mockedReport.getReceivablesByClient.mockResolvedValueOnce([
        {
          invoice_number: "SJ-1",
          invoice_date: "01/12/2026",
          invoice_value: 100,
          paid_amount: 50,
          payment_date: "05/12/2026",
          balance_due: 50,
        },
        {
          invoice_number: "SJ-1",
          invoice_date: "01/12/2026",
          invoice_value: 100,
          paid_amount: 30,
          payment_date: "06/12/2026",
          balance_due: 50,
        },
        {
          invoice_number: "SJ-2",
          invoice_date: "02/12/2026",
          invoice_value: 200,
          paid_amount: 200,
          payment_date: "03/12/2026",
          balance_due: 0,
        },
        {
          invoice_number: "TOTAL",
          invoice_date: null,
          invoice_value: 300,
          paid_amount: 280,
          payment_date: null,
          balance_due: 50,
        },
      ]);

      const result = await analystService.getReceivables({
        clientName: "C",
        clientCity: "Bandung",
      });

      expect(mockedRepo.findClientsByName).toHaveBeenCalledWith(
        "C",
        "Bandung",
        5,
      );
      expect(mockedReport.getReceivablesByClient).toHaveBeenCalledWith(7);
      expect(result).toMatchObject({
        found: true,
        client: { name: "C", city: "Bandung" },
        includesPaid: false,
        summary: {
          invoiceCount: 1,
          totalInvoiceValue: 100,
          totalPaidAmount: 80,
          outstandingBalance: 50,
        },
        truncated: false,
      });
      expect(result.rows).toEqual([
        {
          invoiceNumber: "SJ-1",
          invoiceDate: "2026-12-01",
          invoiceValue: 100,
          paidAmount: 80,
          balanceDue: 50,
          paymentDates: ["2026-12-05", "2026-12-06"],
        },
      ]);
    });

    it("returns candidates instead of guessing when client names are ambiguous", async () => {
      mockedRepo.findClientsByName.mockResolvedValueOnce([
        { id: 1, name: "Kopi A", city: "Jakarta" },
        { id: 2, name: "Kopi B", city: "Bandung" },
      ]);

      const result = await analystService.getReceivables({
        clientName: "Kopi",
      });

      expect(result).toMatchObject({
        found: false,
        ambiguous: true,
        matches: [
          { id: 1, name: "Kopi A", city: "Jakarta" },
          { id: 2, name: "Kopi B", city: "Bandung" },
        ],
      });
      expect(mockedReport.getReceivablesByClient).not.toHaveBeenCalled();
    });

    it("prefers an exact client name match over partial matches", async () => {
      mockedRepo.findClientsByName.mockResolvedValueOnce([
        { id: 1, name: "Kopi", city: "Jakarta" },
        { id: 2, name: "Kopi A", city: "Bandung" },
      ]);
      mockedReport.getReceivablesByClient.mockResolvedValueOnce([
        {
          invoice_number: "TOTAL",
          invoice_date: null,
          invoice_value: 0,
          paid_amount: 0,
          payment_date: null,
          balance_due: 0,
        },
      ]);

      const result = await analystService.getReceivables({ clientName: "Kopi" });

      expect(result).toMatchObject({
        found: true,
        client: { name: "Kopi", city: "Jakarta" },
      });
      expect(mockedReport.getReceivablesByClient).toHaveBeenCalledWith(1);
    });

    it("returns not found when no client matches", async () => {
      mockedRepo.findClientsByName.mockResolvedValueOnce([]);

      const result = await analystService.getPayables({
        clientName: "Tidak Ada",
      });

      expect(result).toMatchObject({
        found: false,
        ambiguous: false,
        matches: [],
      });
    });

    it("uses the payables queries for the payables tool", async () => {
      mockedReport.getAllPayables.mockResolvedValueOnce([
        {
          name: "Supplier A",
          invoice_value: 500,
          paid_amount: 200,
          balance_due: 300,
        },
        {
          name: "TOTAL",
          invoice_value: 500,
          paid_amount: 200,
          balance_due: 300,
        },
      ]);

      const result = await analystService.getPayables({});

      expect(mockedReport.getAllPayables).toHaveBeenCalledTimes(1);
      expect(result.summary).toEqual({
        clientCount: 1,
        totalInvoiceValue: 500,
        totalPaidAmount: 200,
        outstandingBalance: 300,
      });
      expect(result.rows).toEqual([
        {
          name: "Supplier A",
          invoiceValue: 500,
          paidAmount: 200,
          balanceDue: 300,
        },
      ]);
    });
  });

  describe("getStockLevels", () => {
    it("passes filter options, fetches limit + 1, and detects truncation", async () => {
      mockedRepo.getStockLevels.mockResolvedValueOnce([
        {
          id: 1,
          name: "Kopi A",
          unit: "kg",
          initialStock: 10,
          endingStock: 2,
          productPrice: 1000,
          sellingPrice: 1500,
          capitalCost: 900,
        },
        {
          id: 2,
          name: "Kopi B",
          unit: "kg",
          initialStock: 10,
          endingStock: 3,
          productPrice: 1000,
          sellingPrice: 1500,
          capitalCost: 900,
        },
        {
          id: 3,
          name: "Kopi C",
          unit: "kg",
          initialStock: 10,
          endingStock: 4,
          productPrice: 1000,
          sellingPrice: 1500,
          capitalCost: 900,
        },
      ]);

      const result = await analystService.getStockLevels({
        search: "Kopi",
        lowStockOnly: true,
        limit: 2,
      });

      expect(mockedRepo.getStockLevels).toHaveBeenCalledWith({
        search: "Kopi",
        lowStockOnly: true,
        limit: 3,
        threshold: 5,
      });
      expect(result).toMatchObject({
        lowStockThreshold: 5,
        lowStockOnly: true,
        truncated: true,
        limit: 2,
      });
      expect(result.rows).toHaveLength(2);
    });
  });

  describe("getInventoryLedger", () => {
    const ledgerRows = [
      {
        invoice_number: null,
        invoice_date: null,
        name: "SALDO AWAL",
        city: null,
        type: null,
        price: null,
        qty_in: null,
        qty_out: null,
        final_qty: 10,
      },
      {
        row_number: 1,
        invoice_number: "PB-1",
        invoice_date: "01/12/2026",
        name: "Supplier",
        city: "Bandung",
        type: "B" as const,
        price: 1000,
        qty_in: 5,
        qty_out: null,
        final_qty: 15,
      },
      {
        row_number: 2,
        invoice_number: "SJ-1",
        invoice_date: "02/12/2026",
        name: "Client",
        city: "Jakarta",
        type: "J" as const,
        price: 1200,
        qty_in: null,
        qty_out: 3,
        final_qty: 12,
      },
      {
        row_number: 3,
        invoice_number: "SJ-2",
        invoice_date: "03/12/2026",
        name: "Client",
        city: "Jakarta",
        type: "J" as const,
        price: 1200,
        qty_in: null,
        qty_out: 2,
        final_qty: 10,
      },
      {
        invoice_number: null,
        invoice_date: null,
        name: "TOTAL QTY",
        city: null,
        type: null,
        price: null,
        qty_in: 5,
        qty_out: 5,
        final_qty: 10,
      },
    ];

    it("prefers an exact stock match and returns summary plus latest transactions", async () => {
      mockedRepo.findStocksByName.mockResolvedValueOnce([
        { id: 1, name: "Kopi Hitam", unit: "kg" },
        { id: 2, name: "Kopi Hitam Premium", unit: "kg" },
      ]);
      mockedReport.getInventoryLedgers.mockResolvedValueOnce(ledgerRows);

      const result = await analystService.getInventoryLedger(
        { stockName: "kopi hitam", limit: 2 },
        "Asia/Jakarta",
      );

      expect(mockedReport.getInventoryLedgers).toHaveBeenCalledWith(1);
      expect(result).toMatchObject({
        found: true,
        stock: { name: "Kopi Hitam", unit: "kg" },
        summary: {
          openingStock: 10,
          totalQtyIn: 5,
          totalQtyOut: 5,
          endingStock: 10,
          transactionCount: 3,
        },
        truncated: true,
        limit: 2,
      });
      expect(result.rows).toEqual([
        expect.objectContaining({
          invoice_number: "SJ-1",
          invoice_date: "2026-12-02",
          final_qty: 12,
        }),
        expect.objectContaining({
          invoice_number: "SJ-2",
          invoice_date: "2026-12-03",
          final_qty: 10,
        }),
      ]);
    });

    it("returns candidates without reading the ledger when the stock name is ambiguous", async () => {
      mockedRepo.findStocksByName.mockResolvedValueOnce([
        { id: 1, name: "Kopi Hitam", unit: "kg" },
        { id: 2, name: "Kopi Putih", unit: "kg" },
      ]);

      const result = await analystService.getInventoryLedger({
        stockName: "Kopi",
      });

      expect(result).toMatchObject({
        found: false,
        ambiguous: true,
        matches: [
          { id: 1, name: "Kopi Hitam", unit: "kg" },
          { id: 2, name: "Kopi Putih", unit: "kg" },
        ],
      });
      expect(mockedReport.getInventoryLedgers).not.toHaveBeenCalled();
    });

    it("returns not found when no stock matches", async () => {
      mockedRepo.findStocksByName.mockResolvedValueOnce([]);

      const result = await analystService.getInventoryLedger({
        stockName: "Tidak Ada",
      });

      expect(result).toMatchObject({ found: false, ambiguous: false, matches: [] });
    });
  });

  describe("getAssetValue", () => {
    it("sorts items by total value and limits output", async () => {
      mockedReport.getAssetValues.mockResolvedValueOnce({
        grandTotalAssetValue: 600,
        items: [
          { itemName: "A", quantity: 1, purchasePrice: 100, totalValue: 100 },
          { itemName: "B", quantity: 2, purchasePrice: 200, totalValue: 400 },
          { itemName: "C", quantity: 1, purchasePrice: 100, totalValue: 100 },
        ],
      });

      const result = await analystService.getAssetValue({ limit: 2 });

      expect(result).toMatchObject({
        grandTotalAssetValue: 600,
        itemCount: 3,
        truncated: true,
        limit: 2,
      });
      expect(result.items.map((item) => item.itemName)).toEqual(["B", "A"]);
    });
  });

  describe("getPurchaseReport", () => {
    it("returns purchase summary metrics with rounded average invoice value", async () => {
      mockedRepo.getPurchaseOverview.mockResolvedValueOnce({
        invoiceCount: 3,
        invoicedAmount: 1000,
        outstandingBalance: 400,
        paymentsMade: 250,
      });

      const result = await analystService.getPurchaseReport(
        { from: "2026-05-01", to: "2026-05-31" },
        "Asia/Jakarta",
      );

      expect(result).toMatchObject({
        period: {
          from: "2026-05-01",
          to: "2026-05-31",
          timezone: "Asia/Jakarta",
        },
        groupBy: "summary",
        metrics: {
          invoiceCount: 3,
          invoicedAmount: 1000,
          averageInvoiceValue: 333,
          outstandingBalance: 400,
          paymentsMade: 250,
        },
      });
    });

    it("returns truncated supplier and stock rows with fetch limit + 1", async () => {
      mockedRepo.getPurchasesByClient.mockResolvedValueOnce([
        {
          clientName: "Supplier A",
          clientCity: "Jakarta",
          invoiceCount: 2,
          invoicedAmount: 300,
          outstandingBalance: 100,
        },
        {
          clientName: "Supplier B",
          clientCity: "Bandung",
          invoiceCount: 1,
          invoicedAmount: 200,
          outstandingBalance: 0,
        },
        {
          clientName: "Supplier C",
          clientCity: "Surabaya",
          invoiceCount: 1,
          invoicedAmount: 100,
          outstandingBalance: 0,
        },
      ]);
      mockedRepo.getPurchasesByStock.mockResolvedValueOnce([]);

      const clientResult = await analystService.getPurchaseReport({
        groupBy: "client",
        limit: 2,
      });
      const stockResult = await analystService.getPurchaseReport({
        groupBy: "stock",
      });

      expect(mockedRepo.getPurchasesByClient).toHaveBeenCalledWith(
        expect.any(Date),
        expect.any(Date),
        3,
      );
      expect(mockedRepo.getPurchasesByStock).toHaveBeenCalledWith(
        expect.any(Date),
        expect.any(Date),
        21,
      );
      expect(clientResult.rows).toHaveLength(2);
      expect(clientResult.truncated).toBe(true);
      expect(clientResult.basis).toContain("nilai faktur");
      expect(stockResult.basis).toContain("total_price");
      expect(stockResult.truncated).toBe(false);
    });

    it("rejects an unsupported groupBy", async () => {
      await expect(
        analystService.getPurchaseReport({
          groupBy: "unknown" as never,
        }),
      ).rejects.toBeInstanceOf(AppError);
    });
  });

  describe("returns reports", () => {
    const summary = {
      returnCount: 2,
      invoiceCount: 1,
      qtyReturned: 3,
      returnValue: 500,
    };

    it("reports sales returns by client and detects truncation", async () => {
      mockedRepo.getSalesReturnsOverview.mockResolvedValueOnce(summary);
      mockedRepo.getSalesReturnsByClient.mockResolvedValueOnce([
        {
          clientName: "Client A",
          clientCity: "Jakarta",
          returnCount: 1,
          qtyReturned: 2,
          returnValue: 300,
        },
        {
          clientName: "Client B",
          clientCity: "Bandung",
          returnCount: 1,
          qtyReturned: 1,
          returnValue: 200,
        },
        {
          clientName: "Client C",
          clientCity: "Surabaya",
          returnCount: 1,
          qtyReturned: 1,
          returnValue: 100,
        },
      ]);

      const result = await analystService.getSalesReturnsReport({
        from: "2026-05-01",
        to: "2026-05-31",
        limit: 2,
      });

      expect(mockedRepo.getSalesReturnsByClient).toHaveBeenCalledWith(
        expect.any(Date),
        expect.any(Date),
        3,
      );
      expect(result).toMatchObject({
        kind: "sales",
        groupBy: "client",
        summary,
        truncated: true,
        limit: 2,
      });
      expect(result.rows).toHaveLength(2);
    });

    it("routes stock grouping to the stock returns queries", async () => {
      mockedRepo.getSalesReturnsOverview.mockResolvedValueOnce(summary);
      mockedRepo.getSalesReturnsByStock.mockResolvedValueOnce([
        {
          stockName: "Barang A",
          unit: "kg",
          qtyReturned: 2,
          returnValue: 300,
        },
      ]);

      const result = await analystService.getSalesReturnsReport({
        groupBy: "stock",
      });

      expect(mockedRepo.getSalesReturnsByStock).toHaveBeenCalledTimes(1);
      expect(result.rows).toHaveLength(1);
      expect(result.groupBy).toBe("stock");
    });

    it("uses purchase returns queries for purchase returns", async () => {
      mockedRepo.getPurchaseReturnsOverview.mockResolvedValueOnce(summary);
      mockedRepo.getPurchaseReturnsByClient.mockResolvedValueOnce([]);

      const result = await analystService.getPurchaseReturnsReport({});

      expect(mockedRepo.getPurchaseReturnsOverview).toHaveBeenCalledTimes(1);
      expect(mockedRepo.getPurchaseReturnsByClient).toHaveBeenCalledWith(
        expect.any(Date),
        expect.any(Date),
        21,
      );
      expect(result.kind).toBe("purchase");
      expect(result.groupBy).toBe("client");
      expect(result.truncated).toBe(false);
    });
  });

  describe("getClientSummary", () => {
    const clientMatch = {
      id: 7,
      name: "Kopi",
      city: "Jakarta",
      initialReceivableBalance: 100,
      endingReceivableBalance: 500,
      initialPayableBalance: 50,
      endingPayableBalance: 0,
    };

    it("returns stored balances for a resolved client", async () => {
      mockedRepo.findClientSummariesByName.mockResolvedValueOnce([clientMatch]);

      const result = await analystService.getClientSummary({
        clientName: "Kopi",
      });

      expect(mockedRepo.findClientSummariesByName).toHaveBeenCalledWith(
        "Kopi",
        undefined,
        5,
      );
      expect(result).toEqual({
        found: true,
        client: {
          name: "Kopi",
          city: "Jakarta",
          initialReceivableBalance: 100,
          endingReceivableBalance: 500,
          initialPayableBalance: 50,
          endingPayableBalance: 0,
        },
        note: "Saldo berasal dari data master client yang tersimpan saat ini; data kontak tidak disertakan.",
      });
    });

    it("prefers an exact name match over partial matches", async () => {
      mockedRepo.findClientSummariesByName.mockResolvedValueOnce([
        clientMatch,
        { ...clientMatch, id: 8, name: "Kopi A", city: "Bandung" },
      ]);

      const result = await analystService.getClientSummary({
        clientName: "kopi",
      });

      expect(result).toMatchObject({
        found: true,
        client: { name: "Kopi", city: "Jakarta" },
      });
    });

    it("returns candidate names and cities without balances when ambiguous", async () => {
      mockedRepo.findClientSummariesByName.mockResolvedValueOnce([
        clientMatch,
        { ...clientMatch, id: 8, name: "Kopi A", city: "Bandung" },
      ]);

      const result = await analystService.getClientSummary({
        clientName: "Kop",
      });

      expect(result).toMatchObject({
        found: false,
        ambiguous: true,
        matches: [
          { name: "Kopi", city: "Jakarta" },
          { name: "Kopi A", city: "Bandung" },
        ],
      });
      if (!("matches" in result) || !result.matches) {
        throw new Error("expected ambiguous matches");
      }
      expect(result.matches[0]).not.toHaveProperty("endingReceivableBalance");
    });

    it("returns not found when no client matches", async () => {
      mockedRepo.findClientSummariesByName.mockResolvedValueOnce([]);

      const result = await analystService.getClientSummary({
        clientName: "Tidak Ada",
      });

      expect(result).toMatchObject({
        found: false,
        ambiguous: false,
        matches: [],
      });
    });
  });
});
