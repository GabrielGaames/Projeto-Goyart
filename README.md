# GOYART — catálogo 3D

Catálogo estático, responsivo, com Supabase e pedido de orçamento pelo WhatsApp. Sem carrinho, pagamento ou estoque.

## Atualizar o site existente

1. Extraia os dois arquivos ZIP separadamente: o código e o catálogo de importação. Guarde uma cópia da pasta que você usou na primeira publicação.
2. O arquivo `site/config.js` já está preenchido com a URL e a chave pública enviadas. Confira os dados se a conexão com o Supabase não funcionar. Nunca use service_role, secret ou senhas no frontend.
3. Não execute SQL novamente. O banco, usuário de administração, contato e produtos existentes continuam os mesmos. O arquivo `supabase.sql` serve apenas para uma nova instalação.
4. Crie ou atualize um repositório **privado** no GitHub; envie `site/`, `wrangler.jsonc`, `.gitignore`, este README e, opcionalmente, o SQL. Não envie a pasta `catalogo-importacao/` (ela é local, com referências de terceiros).
5. No Cloudflare, abra **Workers & Pages > green-heart-0671 > Settings > Builds > Connect** e conecte seu repositório. Selecione a branch principal e a raiz do projeto. Não precisa de build; o comando de deploy é `npx wrangler deploy`. O Worker e a pasta de assets já estão configurados no `wrangler.jsonc`. Confirme o nome do seu Worker antes de publicar.
6. Confirme que o novo deploy aparece no endereço que já funcionava: https://green-heart-0671.gabriellucio05001.workers.dev
7. Alternativa: se quiser manter o método manual, envie somente o conteúdo de `site/` configurado ao Worker. Não envie o ZIP completo.

Referência Cloudflare: https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/

## Importar os produtos e fotos

1. Entre na área administrativa com a mesma conta do Supabase.
2. Abra **Importar catálogo em lote**. Escolha no computador a pasta `catalogo-importacao` extraída do ZIP (contém `catalogo.json` e a subpasta `fotos`).
3. Revise as imagens, nomes e categorias. Selecione os produtos. Não selecione itens sem autorização de uso da imagem e comercialização do modelo.
4. Marque a confirmação de direitos. Por padrão, os produtos ficam ocultos; marque a opção de publicação imediata apenas para referências revisadas e autorizadas.
5. Clique em **Importar selecionados** e aguarde. A importação usa o Supabase atual e cria categorias faltantes; se já existir um produto com o mesmo nome e categoria, ele será preservado. Em caso de falha, entre novamente e repita apenas o necessário. Não rode duas importações simultaneamente em abas diferentes.
6. Revise e edite material, medidas, disponibilidade e descrição de cada modelo. Não atribuímos material, tamanho, preço ou estoque sem informações.
7. Configure seu WhatsApp se ainda não foi configurado. Ao acessar uma ficha, o cliente pode solicitar orçamento.

### Atenção às imagens

As imagens editadas são referências ilustrativas, não fotos comprovadas de estoque. Algumas não puderam ser editadas e foram mantidas como referência original. Confirme as licenças do modelo e da imagem e substitua preferencialmente por fotos de suas próprias impressões antes de divulgar. O bucket do Supabase é público: imagens importadas podem ser acessadas por URL mesmo se a ficha estiver oculta. Não envie imagens sem autorização. O site não publica os arquivos locais da pasta de importação.

## Teste

Abra o site em janela anônima, faça login em outra janela e confira busca, categorias, fotos, edição de produtos, publicação e botão WhatsApp. Configure o Supabase antes de usar o importador. Não coloque chaves privadas no GitHub.

Para teste local: dentro da pasta `site`, execute `python -m http.server 8000` e abra http://localhost:8000. Sem config, a edição manual funciona apenas como prévia local; importação em lote requer o banco.
