import { Controller, useFormContext } from "react-hook-form";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "../ui/combobox";
import { Field, FieldError, FieldLabel } from "../ui/field";

type ComboboxFieldProps = {
  name: string;
  label: string;
  placeholder?: string;
  disabled?: boolean;
  isInDialog?: boolean;
  items: {
    id: number;
    name: string;
  }[];
};

export default function ComboboxField({
  name,
  label,
  placeholder,
  disabled,
  isInDialog,
  items,
}: ComboboxFieldProps) {
  const { control } = useFormContext();

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => {
        const selectedItem = items.find((item) => item.id === field.value);

        return (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel>{label}</FieldLabel>
            <Combobox
              items={items}
              value={selectedItem ?? null}
              itemToStringLabel={(item) => item.name}
              onValueChange={(item) => {
                if (item) {
                  field.onChange(item.id);
                }
              }}
            >
              <ComboboxInput
                placeholder={placeholder}
                aria-invalid={fieldState.invalid ? "true" : "false"}
                onBlur={field.onBlur}
                disabled={disabled}
                ref={(e) => {
                  field.ref(e);
                }}
              />
              <ComboboxContent
                className={isInDialog ? "z-9999 max-h-50 overflow-auto" : ""}
              >
                <ComboboxEmpty>No Items Found</ComboboxEmpty>
                <ComboboxList>
                  {(item) => (
                    <ComboboxItem
                      key={item.id}
                      value={item}
                      className={
                        isInDialog ? "cursor-pointer pointer-events-auto" : ""
                      }
                    >
                      {item.name}
                    </ComboboxItem>
                  )}
                </ComboboxList>
              </ComboboxContent>
            </Combobox>
            {fieldState.error && (
              <FieldError>{fieldState.error.message}</FieldError>
            )}
          </Field>
        );
      }}
    />
  );
}
