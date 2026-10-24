import { useSuspenseQuery } from "@tanstack/react-query";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { casesQuery } from "@/lib/queries";

export function CasePicker({ value, onChange }: { value?: string | undefined; onChange: (id: string) => void }) {
  const { data } = useSuspenseQuery(casesQuery);
  return (
    <Select {...(value ? { value } : {})} onValueChange={onChange}>
      <SelectTrigger className="w-full sm:w-80 bg-card">
        <SelectValue placeholder="Choose a case" />
      </SelectTrigger>
      <SelectContent>
        {data.map((c) => (
          <SelectItem key={c.id} value={c.id}>
            {c.patient_name} · {c.hospital}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
