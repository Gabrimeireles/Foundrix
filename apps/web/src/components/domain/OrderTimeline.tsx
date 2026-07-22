export type OrderTimelineStep = { label: string; date?: string };

export function OrderTimeline({ steps, currentIndex }: { steps: OrderTimelineStep[]; currentIndex: number }) {
  return (
    <div>
      {steps.map((step, i) => {
        const reached = i <= currentIndex;
        const isLast = i === steps.length - 1;
        return (
          <div key={step.label} className="flex gap-3.5">
            <div className="flex flex-col items-center flex-none">
              <div className={`w-3.5 h-3.5 rounded-full mt-0.5 ${reached ? "bg-orange-500" : "bg-graphite-600"}`} />
              {!isLast && <div className={`w-0.5 flex-1 min-h-[28px] ${i < currentIndex ? "bg-orange-500" : "bg-graphite-600"}`} />}
            </div>
            <div className="pb-6">
              <span className={`font-semibold text-body-md ${reached ? "text-white" : "text-graphite-400"}`}>{step.label}</span>
              {step.date && <div className="text-body-sm text-graphite-300 mt-0.5">{step.date}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
