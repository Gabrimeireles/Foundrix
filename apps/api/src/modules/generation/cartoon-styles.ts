/**
 * Estilos de cartoonização pré-definidos pela loja — FR-001: o cliente
 * escolhe um destes, nunca digita um prompt livre.
 */
export const CARTOON_STYLES = {
  PIXAR_3D: "Redesenhe a pessoa da foto como um personagem de animação 3D estilo Pixar/Disney, mantendo as características faciais reconhecíveis, fundo neutro.",
  ANIME: "Redesenhe a pessoa da foto como um personagem de anime japonês, traços definidos, mantendo as características faciais reconhecíveis, fundo neutro.",
  CHIBI: "Redesenhe a pessoa da foto como um personagem chibi fofo, proporções exageradas (cabeça grande, corpo pequeno), mantendo as características faciais reconhecíveis, fundo neutro.",
  COMIC_POP: "Redesenhe a pessoa da foto como um personagem de quadrinho pop art, contornos fortes, cores vibrantes, mantendo as características faciais reconhecíveis, fundo neutro."
} as const;

export type CartoonStyleKey = keyof typeof CARTOON_STYLES;

export function isValidCartoonStyle(value: string): value is CartoonStyleKey {
  return value in CARTOON_STYLES;
}
