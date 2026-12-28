import { useQuery } from "@tanstack/react-query";
import {
  getCashEntries,
  getCashReport,
} from "./cash.api";
import {
  getCashEntriesKey,
  getCashReportKey,
} from "./cash.keys";

export const useGetCashEntries = () => {
  return useQuery({
    queryKey: getCashEntriesKey(),
    queryFn: getCashEntries,
  });
};

export const useGetCashReport = (
  startDate: string,
  endDate: string,
  enabled: boolean,
) => {
  return useQuery({
    queryKey: getCashReportKey(startDate, endDate),
    queryFn: () => getCashReport(startDate, endDate),
    select: (data) => data.data,
    enabled,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
};
