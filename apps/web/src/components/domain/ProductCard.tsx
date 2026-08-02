import { Skeleton } from "@/components/ui/skeleton";

export function ProductCard({
  name,
  price,
  imageUrl,
  onBuy
}: {
  name: string;
  price: string;
  imageUrl?: string | null;
  onBuy: () => void;
}) {
  return (
    <div className="bg-white border border-surface-border rounded-2xl p-3.5 flex flex-col">
      <div className="aspect-square rounded-lg mb-2.5 overflow-hidden">
        {imageUrl ? (
          <img src={imageUrl} alt={name} className="w-full h-full object-cover" />
        ) : (
          <Skeleton label="produto" tone="light" className="w-full h-full" />
        )}
      </div>
      <div className="font-bold text-body-sm text-surface-text mb-0.5 line-clamp-2">{name}</div>
      <div className="font-bold text-body-sm text-orange-500 mb-3">{price}</div>
      <button onClick={onBuy} className="mt-auto bg-orange-500 hover:bg-orange-600 text-white font-bold text-body-sm py-2.5 rounded-md transition-colors">
        Comprar
      </button>
    </div>
  );
}
