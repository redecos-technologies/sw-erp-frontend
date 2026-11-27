import { addWeeks, getDaysInMonth, getISODay, addDays, format } from "date-fns";
import { CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { dateFromIsoWeek, isoWeekInfo, weeksInIsoYear } from "@/utils/iso-week";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

interface Props { selected: Date; today: Date; onChange: (d: Date) => void }

/** Week, month, year and date controls — all derived from the single selected date so they stay in sync. */
export function CalendarControls({ selected, today, onChange }: Props) {
  const { week, year: isoYear } = isoWeekInfo(selected);
  const years = Array.from({ length: 7 }, (_, i) => today.getFullYear() - 3 + i);
  const weeks = Array.from({ length: weeksInIsoYear(isoYear) }, (_, i) => i + 1);

  const setMonthYear = (y: number, m: number) => {
    const day = Math.min(selected.getDate(), getDaysInMonth(new Date(y, m, 1)));
    onChange(new Date(y, m, day));
  };
  const setWeek = (w: number) => onChange(addDays(dateFromIsoWeek(isoYear, w), getISODay(selected) - 1));

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="flex items-center rounded-md border bg-card">
        <Button variant="ghost" size="icon" className="size-8 rounded-r-none" aria-label="Previous week" onClick={() => onChange(addWeeks(selected, -1))}><ChevronLeft className="size-4" /></Button>
        <Button variant="ghost" size="sm" className="h-8 rounded-none border-x px-3 text-xs font-medium" onClick={() => onChange(today)}>Today</Button>
        <Button variant="ghost" size="icon" className="size-8 rounded-l-none" aria-label="Next week" onClick={() => onChange(addWeeks(selected, 1))}><ChevronRight className="size-4" /></Button>
      </div>
      <Select value={String(selected.getMonth())} onValueChange={(v) => setMonthYear(selected.getFullYear(), Number(v))}>
        <SelectTrigger aria-label="Month" className="h-8 w-[118px] text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>{MONTHS.map((m, i) => <SelectItem key={m} value={String(i)} className="text-xs">{m}</SelectItem>)}</SelectContent>
      </Select>
      <Select value={String(selected.getFullYear())} onValueChange={(v) => setMonthYear(Number(v), selected.getMonth())}>
        <SelectTrigger aria-label="Year" className="h-8 w-[82px] text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>{years.map((y) => <SelectItem key={y} value={String(y)} className="text-xs">{y}</SelectItem>)}</SelectContent>
      </Select>
      <Select value={String(week)} onValueChange={(v) => setWeek(Number(v))}>
        <SelectTrigger aria-label="ISO week" className="h-8 w-[92px] text-xs"><SelectValue /></SelectTrigger>
        <SelectContent className="max-h-72">{weeks.map((w) => <SelectItem key={w} value={String(w)} className="text-xs">Week {w}</SelectItem>)}</SelectContent>
      </Select>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs"><CalendarIcon className="size-3.5" />{format(selected, "dd MMM yyyy")}</Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="end">
          <Calendar mode="single" selected={selected} onSelect={(d) => d && onChange(d)} weekStartsOn={1} showWeekNumber defaultMonth={selected} className="pointer-events-auto p-3" />
        </PopoverContent>
      </Popover>
    </div>
  );
}
