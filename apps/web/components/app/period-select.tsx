import { Select } from '@/components/ui/field';

export const PeriodSelect = ({
  value,
  onChange,
  available,
}: {
  value: number;
  onChange: (months: number) => void;
  available: number;
}) => (
  <Select
    aria-label="Period"
    className="w-auto"
    value={value}
    onChange={(e) => onChange(Number(e.target.value))}
  >
    <option value={3}>Last 3 months</option>
    <option value={6}>Last 6 months</option>
    <option value={12}>Last 12 months</option>
    {available > 12 && <option value={600}>All {available} months</option>}
  </Select>
);
