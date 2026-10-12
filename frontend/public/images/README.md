# Imagens fixas do app

Imagens **fixas** que fazem parte do app (logo, imagens de fundo, ícones
decorativos, ilustrações). Ficam versionadas no repositório e são servidas pelo
Vite "como estão", sem processamento.

## Como usar

Jogue o arquivo aqui dentro (pode criar subpastas, ex: `images/backgrounds/`) e
referencie pelo caminho a partir da raiz pública:

```tsx
// arquivo em: frontend/public/images/logo.png
<img src="/images/logo.png" alt="Logo" />
```

> O caminho começa em `/images/...` (NÃO inclui `public/`), porque tudo que está
> em `public/` é servido a partir da raiz do site.

## Quando usar esta pasta vs `src/assets/`

- **`public/images/`** (esta pasta): imagem referenciada por caminho/URL. Simples,
  bom pra a maioria dos casos. O nome do arquivo é preservado.
- **`src/assets/`**: imagem **importada** no código (`import x from '...'`). O Vite
  otimiza e adiciona um hash ao nome (cache busting). Use quando a imagem é usada
  dentro de um componente específico e você quer a otimização do bundler.

## O que NÃO vai aqui

- Fotos das latas do catálogo (essas vêm de `photo_url` / upload).
- Fotos do diário (upload do usuário em tempo de uso).
- Prints e referências de design que servem só pra orientar o desenvolvimento:
  esses vão em `docs/design-references/` (fora do app).
