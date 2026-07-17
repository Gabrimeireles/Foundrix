// Marca Foundrix como texto real (não imagem) — evita depender de tagline
// "assada" num raster (o lockup gerado por IA saiu com erro de digitação:
// ver docs/brand/foundrix-lockup-COM-ERRO-tagline.png, não usar esse arquivo).
type BrandMarkProps = {
  withTagline?: boolean;
  className?: string;
};

export function BrandMark({ withTagline = false, className = "" }: BrandMarkProps) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <img
        src="/brand/foundrix-icon-square.png"
        alt="Foundrix"
        className="h-8 w-8"
      />
      <div>
        <span className="font-display text-display-sm text-white">
          FOUNDRI<span className="text-orange-500">X</span>
        </span>
        {withTagline && (
          <p className="text-label uppercase tracking-wide text-orange-500">
            Impressão 3D · Criação · Inovação
          </p>
        )}
      </div>
    </div>
  );
}
