import { useSuspenseQuery } from "@tanstack/react-query";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { casesQuery } from "@/lib/queries";

export function CasePicker({ value, onChange }: { value?: string | undefined; onChange: (id: string) => void }) {
  const { data } = useSuspenseQuery(casesQuery);
  return (
    <Select {...(value ? { value } : {})} onValueChange={onChange}>
       <SelectTrigger className="w-full sm:w-auto sm:min-w-80 sm:max-w-full bg-card">
        <SelectValue placeholder="Choose a case" />
      </SelectTrigger>
      <SelectContent>
        {data.map((c) => (
          <SelectItem key={c.id} value={c.id}>
            {c.case_code} · {c.patient_name} · {c.hospital}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
