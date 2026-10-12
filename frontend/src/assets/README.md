# Assets importados por componentes

Imagens (e outros assets) que o código **importa diretamente**. O Vite processa,
otimiza e versiona com hash no nome do arquivo (cache busting automático).

## Como usar

```tsx
// arquivo em: frontend/src/assets/hero.png
import hero from '../assets/hero.png'

<img src={hero} alt="Hero" />
```

## Quando usar esta pasta vs `public/images/`

- **`src/assets/`** (esta pasta): a imagem é importada no código. Melhor otimização,
  mas o nome final do arquivo muda (ganha um hash). Use pra imagens acopladas a um
  componente.
- **`public/images/`**: a imagem é referenciada por caminho fixo (`/images/...`).
  Mais simples, nome preservado. Use pra logo, fundos e ícones gerais.

Na dúvida, `public/images/` resolve a maioria dos casos.
