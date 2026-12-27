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

  describe("getReport", () => {
    it("returns sales summary metrics with resolved period and rounded average", async () => {
      mockedRepo.getSalesOverview.mockResolvedValueOnce({
        invoiceCount: 3,
        invoicedAmount: 1000,
        outstandingBalance: 200,
        grossProfit: 300,
        paymentsReceived: 400,
        salesReturnCount: 1,
      });

      const result = await analystService.getReport(
        {
          dataset: "sales",
          groupBy: "summary",
          from: "2026-12-01",
          to: "2026-12-31",
        },
        "Asia/Jakarta",
      );

      const [fromDate, toDate] = mockedRepo.getSalesOverview.mock.calls[0];
      expect(fromDate.toISOString()).toBe("2026-11-30T17:00:00.000Z");
      expect(toDate.toISOString()).toBe("2026-12-31T16:59:59.999Z");
      expect(result).toMatchObject({
        dataset: "sales",
        groupBy: "summary",
        period: {
          from: "2026-12-01",
          to: "2026-12-31",
          timezone: "Asia/Jakarta",
        },
        metrics: {
          invoiceCount: 3,
          invoicedAmount: 1000,
          averageInvoiceValue: 333,
          grossProfit: 300,
          paymentsReceived: 400,
          outstandingBalance: 200,
          salesReturnCount: 1,
        },
      });
      expect(result.basis).toContain("dashboard");
    });

    it("returns purchase summary metrics and zero average without invoices", async () => {
      mockedRepo.getPurchaseOverview.mockResolvedValueOnce({
        invoiceCount: 0,
        invoicedAmount: 0,
        outstandingBalance: 0,
        paymentsMade: 0,
      });

      const result = await analystService.getReport(
        {
          dataset: "purchase",
          groupBy: "summary",
          from: "2026-05-01",
          to: "2026-05-31",
        },
        "Asia/Jakarta",
      );

      expect(result).toMatchObject({
        dataset: "purchase",
        groupBy: "summary",
        metrics: {
          invoiceCount: 0,
          invoicedAmount: 0,
          averageInvoiceValue: 0,
          outstandingBalance: 0,
          paymentsMade: 0,
        },
      });
      expect(result.basis).toContain("pembayaran pembelian");
    });

    it("sorts sales client rows by default metric and detects truncation", async () => {
      mockedRepo.getSalesByClient.mockResolvedValueOnce([
        {
          clientName: "B",
          clientCity: "Bandung",
          invoiceCount: 1,
          invoicedAmount: 200,
          outstandingBalance: 0,
        },
        {
          clientName: "A",
          clientCity: "Jakarta",
          invoiceCount: 2,
          invoicedAmount: 300,
          outstandingBalance: 100,
        },
        {
          clientName: "C",
          clientCity: "Surabaya",
          invoiceCount: 1,
          invoicedAmount: 100,
          outstandingBalance: 0,
        },
      ]);

      const result = await analystService.getReport({
        dataset: "sales",
        groupBy: "client",
        from: "2026-12-01",
        to: "2026-12-31",
        limit: 2,
      });

      expect(mockedRepo.getSalesByClient).toHaveBeenCalledWith(
        expect.any(Date),
        expect.any(Date),
      );
      expect(result).toMatchObject({
        dataset: "sales",
        groupBy: "client",
        sortBy: "invoicedAmount",
        truncated: true,
        limit: 2,
      });
      expect(result.rows).toMatchObject([
        { clientName: "A" },
        { clientName: "B" },
      ]);
      expect(result.basis).toContain("diskon faktur");
    });

    it("supports custom sortBy rankings for sales stock rows", async () => {
      mockedRepo.getSalesByStock.mockResolvedValueOnce([
        {
          stockName: "A",
          unit: "kg",
          invoiceCount: 1,
          qtySold: 10,
          revenue: 1000,
          grossProfit: 200,
        },
        {
          stockName: "B",
          unit: "pcs",
          invoiceCount: 3,
          qtySold: 2,
          revenue: 100,
          grossProfit: 10,
        },
      ]);

      const result = await analystService.getReport({
        dataset: "sales",
        groupBy: "stock",
        sortBy: "invoiceCount",
        limit: 1,
      });

      expect(mockedRepo.getSalesByStock).toHaveBeenCalledWith(
        expect.any(Date),
        expect.any(Date),
      );
      expect(result.sortBy).toBe("invoiceCount");
      expect(result.rows).toHaveLength(1);
      expect(result.rows?.[0]).toMatchObject({ stockName: "B" });
      expect(result.truncated).toBe(true);
    });

    it("routes salesperson breakdown to its repository", async () => {
      mockedRepo.getSalesBySalesperson.mockResolvedValueOnce([]);

      const result = await analystService.getReport({
        dataset: "sales",
        groupBy: "salesperson",
      });

      expect(mockedRepo.getSalesBySalesperson).toHaveBeenCalledWith(
        expect.any(Date),
        expect.any(Date),
      );
      expect(result.truncated).toBe(false);
      expect(result.basis).toContain("salesperson");
    });

    it("returns sorted and truncated purchase supplier and stock rows", async () => {
      mockedRepo.getPurchasesByClient.mockResolvedValueOnce([
        {
          clientName: "Supplier B",
          clientCity: "Bandung",
          invoiceCount: 1,
          invoicedAmount: 200,
          outstandingBalance: 0,
        },
        {
          clientName: "Supplier A",
          clientCity: "Jakarta",
          invoiceCount: 2,
          invoicedAmount: 300,
          outstandingBalance: 100,
        },
        {
          clientName: "Supplier C",
          clientCity: "Surabaya",
          invoiceCount: 1,
          invoicedAmount: 100,
          outstandingBalance: 0,
        },
      ]);
      mockedRepo.getPurchasesByStock.mockResolvedValueOnce([
        {
          stockName: "X",
          unit: "pcs",
          invoiceCount: 1,
          qtyPurchased: 10,
          amount: 1000,
        },
        {
          stockName: "Y",
          unit: "pcs",
          invoiceCount: 2,
          qtyPurchased: 5,
          amount: 500,
        },
      ]);

      const clientResult = await analystService.getReport({
        dataset: "purchase",
        groupBy: "client",
        limit: 2,
      });
      const stockResult = await analystService.getReport({
        dataset: "purchase",
        groupBy: "stock",
        sortBy: "invoiceCount",
        limit: 1,
      });

      expect(mockedRepo.getPurchasesByClient).toHaveBeenCalledWith(
        expect.any(Date),
        expect.any(Date),
      );
      expect(mockedRepo.getPurchasesByStock).toHaveBeenCalledWith(
        expect.any(Date),
        expect.any(Date),
      );
      expect(clientResult.rows).toHaveLength(2);
      expect(clientResult.rows).toMatchObject([
        { clientName: "Supplier A" },
        { clientName: "Supplier B" },
      ]);
      expect(clientResult.truncated).toBe(true);
      expect(clientResult.basis).toContain("supplier");
      expect(stockResult.rows?.[0]).toMatchObject({ stockName: "Y" });
      expect(stockResult.sortBy).toBe("invoiceCount");
      expect(stockResult.basis).toContain("total_price");
    });

    it("merges sales and purchase stock rows for combined transaction counts", async () => {
      mockedRepo.getSalesByStock.mockResolvedValueOnce([
        {
          stockName: "A",
          unit: "kg",
          invoiceCount: 3,
          qtySold: 10,
          revenue: 1000,
          grossProfit: 200,
        },
        {
          stockName: "B",
          unit: "pcs",
          invoiceCount: 1,
          qtySold: 2,
          revenue: 100,
          grossProfit: 10,
        },
        {
          stockName: "C",
          unit: "box",
          invoiceCount: 1,
          qtySold: 3,
          revenue: 300,
          grossProfit: 30,
        },
      ]);
      mockedRepo.getPurchasesByStock.mockResolvedValueOnce([
        {
          stockName: "A",
          unit: "kg",
          invoiceCount: 2,
          qtyPurchased: 4,
          amount: 400,
        },
        {
          stockName: "B",
          unit: "pcs",
          invoiceCount: 4,
          qtyPurchased: 8,
          amount: 800,
        },
        {
          stockName: "E",
          unit: "ltr",
          invoiceCount: 2,
          qtyPurchased: 1,
          amount: 50,
        },
      ]);

      const result = await analystService.getReport({
        dataset: "sales_purchase",
        groupBy: "stock",
        from: "2026-05-01",
        to: "2026-05-31",
        limit: 2,
      });

      expect(result).toMatchObject({
        dataset: "sales_purchase",
        groupBy: "stock",
        sortBy: "transactionCount",
        truncated: true,
        limit: 2,
      });
      expect(result.basis).toContain("retur tidak dihitung");
      expect(result.rows).toEqual([
        {
          stockName: "A",
          unit: "kg",
          transactionCount: 5,
          salesInvoiceCount: 3,
          purchaseInvoiceCount: 2,
          qtySold: 10,
          qtyPurchased: 4,
          salesAmount: 1000,
          purchaseAmount: 400,
        },
        {
          stockName: "B",
          unit: "pcs",
          transactionCount: 5,
          salesInvoiceCount: 1,
          purchaseInvoiceCount: 4,
          qtySold: 2,
          qtyPurchased: 8,
          salesAmount: 100,
          purchaseAmount: 800,
        },
      ]);
    });

    it("keeps purchase-only items when merging combined transaction rows", async () => {
      mockedRepo.getSalesByStock.mockResolvedValueOnce([]);
      mockedRepo.getPurchasesByStock.mockResolvedValueOnce([
        {
          stockName: "E",
          unit: "ltr",
          invoiceCount: 2,
          qtyPurchased: 5,
          amount: 250,
        },
      ]);

      const result = await analystService.getReport({
        dataset: "sales_purchase",
        groupBy: "stock",
      });

      expect(result.truncated).toBe(false);
      expect(result.rows).toEqual([
        {
          stockName: "E",
          unit: "ltr",
          transactionCount: 2,
          salesInvoiceCount: 0,
          purchaseInvoiceCount: 2,
          qtySold: 0,
          qtyPurchased: 5,
          salesAmount: 0,
          purchaseAmount: 250,
        },
      ]);
    });

    it("rejects unsupported dataset/groupBy combinations", async () => {
      await expect(
        analystService.getReport({
          dataset: "purchase",
          groupBy: "salesperson",
        }),
      ).rejects.toBeInstanceOf(AppError);
      await expect(
        analystService.getReport({
          dataset: "sales_purchase",
          groupBy: "client",
        }),
      ).rejects.toBeInstanceOf(AppError);
    });

    it("rejects unsupported sortBy metrics for row reports", async () => {
      await expect(
        analystService.getReport({
          dataset: "sales",
          groupBy: "stock",
          sortBy: "transactionCount",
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
