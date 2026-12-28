"use client";

import { useState } from "react";
import dayjs from "dayjs";
import { CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type DatePickerProps = {
  id?: string;
  value?: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
};

export default function DatePicker({
  id,
  value,
  onChange,
  onBlur,
  placeholder = "Pilih tanggal",
  disabled,
  invalid,
  className,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const selected =
    value && dayjs(value).isValid() ? dayjs(value).toDate() : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            disabled={disabled}
            aria-invalid={invalid ? "true" : "false"}
            onBlur={onBlur}
            className={cn(
              "w-full justify-start gap-2 text-left font-normal",
              !selected && "text-muted-foreground",
              invalid && "border-destructive",
              className,
            )}
          >
            <CalendarIcon className="size-4" />
            {selected ? dayjs(selected).format("DD/MM/YYYY") : placeholder}
          </Button>
        }
      />
      <PopoverContent side="bottom" align="start" className="w-auto p-0">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          onSelect={(date) => {
            if (date) {
              onChange(dayjs(date).format("YYYY-MM-DD"));
              setOpen(false);
            }
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
