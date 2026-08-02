// Marca Foundrix como texto real (não imagem) — evita depender de tagline
// "assada" num raster (o lockup gerado por IA saiu com erro de digitação:
// ver docs/brand/foundrix-lockup-COM-ERRO-tagline.png, não usar esse arquivo).
type BrandMarkProps = {
  withTagline?: boolean;
  className?: string;
  /** "xl" — lockup grande pro menu superior do site; "default" — sidebar admin/rodapé, onde precisa caber em espaço apertado. */
  size?: "default" | "xl";
};

const SIZE_CLASSES = {
  default: { icon: "h-10 w-10 lg:h-11 lg:w-11", text: "text-display-md lg:text-display-lg" },
  // Só o ícone cresce aqui (+200% sobre o tamanho anterior de header) — o
  // texto "FOUNDRIX" segue no mesmo tamanho do default. Fica no fluxo
  // normal (não sobreposto/recortado): a barra do menu cresce junto pra
  // caber o ícone inteiro sem cortar nada.
  xl: { icon: "h-16 w-16 lg:h-20 lg:w-20", text: "text-display-md lg:text-display-lg" }
};

export function BrandMark({ withTagline = false, className = "", size = "default" }: BrandMarkProps) {
  const sizes = SIZE_CLASSES[size];
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <img src="/brand/foundrix-icon-square.png" alt="Foundrix" className={`shrink-0 object-contain ${sizes.icon}`} />
      <div>
        <span className={`font-display ${sizes.text} text-white tracking-wide leading-none`}>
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
