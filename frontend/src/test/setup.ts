import '@testing-library/jest-dom/vitest'

// Garantia extra de determinismo de fuso para os testes de timezone.
// O fuso principal é fixado via cross-env TZ=America/Sao_Paulo no script "test".
// Esta linha reforça o valor caso o ambiente não propague a variável.
if (!process.env.TZ) {
  process.env.TZ = 'America/Sao_Paulo'
}
