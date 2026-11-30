# Roteiro falado: Federação de Credenciais com Keycloak

O texto entre aspas é a fala sugerida. As indicações entre colchetes são orientações e não precisam ser lidas. Ensaiem com cronômetro: o limite é de **15 minutos para a equipe**, seguidos de perguntas. Qualquer integrante pode ser questionado sobre qualquer parte.

**Divisão sugerida (equilibra o tempo):** Diego abre e conduz o cenário e a Parte A (slides 1 a 5). Leonardo conduz a Parte B, no terminal (slides 6 a 8). Gustavo conduz a Parte C e o STRIDE (slides 9 a 11 e 14). João Victor conduz o desafio de MFA e fecha (slides 12, 13 e 15).

**Tempo por bloco:** abertura e cenário, cerca de 2 min (1 a 3); arquitetura e Parte A, cerca de 3 min (4 e 5); Parte B ao vivo, cerca de 4 min (6 a 8); Parte C, cerca de 3 min e 30 s (9 a 11); MFA, cerca de 2 min (12 e 13); STRIDE e fecho, cerca de 1 min (14 e 15). Deixem folga para a demonstração ao vivo.

**Decore este glossário (diz o tipo e por que importa):**
- **IdP de origem**: onde a credencial nasce e é verificada (senha e, para docente, OTP). Aqui é o `idp-univali`, realm `univali`.
- **Broker**: o provedor do parceiro que confia na origem e **reemite** os tokens. Aqui é o `kc-portal`, realm `portal`.
- **Cliente**: quem pede a autenticação. Aqui é o `curl` (`cliente-teste`). **Servidor de recursos**: quem consome o token; aqui o `api-notas`, por introspecção.
- **Authorization Code + PKCE**: fluxo em que o cliente recebe um `code` e o troca por tokens; o PKCE liga o `code` a um segredo que só o cliente legítimo conhece.
- **JWT**: token em três partes (cabeçalho, payload, assinatura). Assinado em **RS256**; a chave pública fica no **JWKS**. Decodificar não é validar.
- **ID token / access token / refresh token**: autenticação do usuário / autorização para a API / renovação sem novo login.
- **claim**: uma afirmação dentro do token (ex.: `matricula`, `aud`, `acr`). **aud**: a audiência, para quem o token vale.
- **RBAC**: controle de acesso por papéis. Aqui `vinculo=docente` vira o papel `gestor` no broker.
- **acr**: nível de garantia da autenticação. **AMR**: métodos usados. **AAL** (NIST SP 800-63-4): níveis de garantia.
- **introspecção**: a API pergunta ao broker se o token está ativo; só responde a quem está na audiência e se autentica.

### Slide 1: Capa

[Diego · cerca de 30 s]

**FALA**

"Boa noite, professor e colegas. Nós somos Diego, Leonardo, Gustavo e João Victor. Neste Trabalho 3 montamos uma federação de credenciais entre dois Keycloak e exercitamos, só com o curl, os protocolos OAuth 2.0 e OpenID Connect: obtivemos, inspecionamos, usamos, adulteramos e revogamos tokens, e no fim implementamos MFA."

### Slide 2: O que veremos

[Diego · cerca de 20 s]

**FALA**

"Primeiro o cenário e a arquitetura. Depois a construção da federação, que é a Parte A. Em seguida os fluxos com curl ao vivo, a Parte B. Então os ataques e defesas, a Parte C, o desafio de MFA e, por fim, o modelo STRIDE e a conclusão."

### Slide 3: Cenário da federação

[Diego · cerca de 1 min]

**FALA**

"O cenário é o mesmo do gov.br ou do entrar com o Google. A Universidade mantém o cadastro de alunos e docentes no seu provedor de identidade. Um parceiro oferece um Portal e precisa autenticar essas pessoas sem guardar as senhas delas. Para isso o parceiro instala o próprio Keycloak, que atua como broker: confia na Universidade, recebe a identidade federada e emite os próprios tokens. No laboratório só existem os dois provedores; o curl faz o papel do cliente e, na introspecção, da API."

**PONTOS**

- A frase-chave do trabalho: a confiança é transitiva, mas **a identidade é reemitida**. O token que o cliente recebe é assinado pelo broker, não pela origem.

### Slide 4: Arquitetura do laboratório

[Diego · cerca de 1 min · apontar o diagrama; clique para ampliar]

**FALA**

"Esta é a arquitetura. À esquerda, dentro da rede do parceiro, estão o broker e os clientes. À direita, o domínio da Universidade, com o IdP de origem. A fronteira TB1 separa o parceiro da origem; a TB2 isola a Universidade. Um detalhe de propósito: o `code` volta para `localhost:9999`, onde nada escuta. O navegador mostra erro de conexão, e nós copiamos o `code` da barra de endereços para trocar por tokens no terminal."

### Slide 5: Parte A, construção da federação

[Diego · cerca de 2 min]

**FALA**

"Na origem criamos o realm `univali`, os usuários ana, bruno e carla com os atributos `matricula` e `vinculo`, e o cliente `portal-broker`, que é confidencial, usa PKCE e tem a URI de redirecionamento exata. É aqui que a confiança começa. No broker criamos o realm `portal`, os papéis `usuario` e `gestor`, e configuramos o provedor federado por descoberta. Três mapeadores fazem o trabalho: dois importam a matrícula e o vínculo, e o terceiro, o `docente-vira-gestor`, converte o vínculo de docente no papel gestor. Esse é o RBAC federado. Sobre a LGPD: cada claim que sai da origem é um dado pessoal compartilhado com outro controlador, então federamos só o necessário. CPF, endereço e telefone não têm finalidade no Portal e não saem da origem."

**PONTOS**

- Por que o `api-notas` precisa estar na audiência: a introspecção só responde `active: true` a quem está no `aud` do token. Isso é a regra de audiência na prática.

### Slide 6: Parte B, Authorization Code + PKCE

[Leonardo · cerca de 1 min 30 s · demonstração no terminal]

**FALA**

"Agora os fluxos com curl. Geramos o verifier e o challenge com o `oidc_lab pkce`, montamos a URL de autorização e abrimos numa janela anônima. Fazemos o login como carla no provedor de origem. O navegador termina em `localhost:9999` com erro, que é o esperado, e copiamos o `code`. No terminal, trocamos o `code` pelos tokens, apresentando o verifier e o segredo do cliente. O PKCE é o que impede que um `code` interceptado seja trocado por outro: pelo navegador só trafega o hash, e o verifier nunca é exposto. Também rodamos o fluxo de dispositivo, da RFC 8628, que é o usado em TVs e CLIs: antes do login a resposta é `authorization_pending`, e depois do consentimento vêm os tokens."

### Slide 7: Token decodificado e RBAC

[Leonardo · cerca de 1 min 15 s]

**FALA**

"Este é o access token da carla, decodificado. Três coisas para notar. Primeiro, o emissor `iss` é o broker, e o `kid` é de uma chave do broker; isso responde a pergunta de quem assina o token: é o broker, não a origem. Segundo, em `realm_access.roles` aparece o papel `gestor`, só para a carla, porque ela é docente; a ana e o bruno entram sem ele. Terceiro, vieram da origem a `matricula` e o `identity_provider`. E repare no `email_verified: false`: o e-mail é verificado na origem, mas o broker não confia nessa afirmação por padrão, porque a opção Trust Email está desligada. Por fim, a lembrança importante: isto é só decodificar; validar exige conferir a assinatura com o JWKS."

### Slide 8: Userinfo, introspecção e perguntas

[Leonardo · cerca de 1 min 15 s]

**FALA**

"Com o access token usamos o `userinfo` e pedimos ao broker, com as credenciais do `api-notas`, que confirme se o token é válido, pela introspecção. Ela responde `active: true`, com a audiência e os papéis. Respondendo às perguntas obrigatórias: a API deve aceitar o access token, porque é o único emitido para ela e com a audiência certa; o ID token é do cliente. Quem assina é o broker. E sobre validar localmente ou introspectar: a validação local é rápida mas não enxerga uma revogação; a introspecção reflete a revogação na hora, ao custo de uma chamada de rede. O cliente que consulta precisa se autenticar, e a resposta só vem se ele estiver na audiência."

### Slide 9: C1, decodificar não é validar

[Gustavo · cerca de 1 min · demonstração]

**FALA**

"Entramos nos ataques, sempre contra o nosso próprio ambiente. No C1 adulteramos o payload para incluir o papel gestor e forjamos um token com `alg: none`, sem assinatura. O decodificador mostra o gestor sem reclamar, porque decodificar não valida nada. Mas o `userinfo` responde 401 e a introspecção responde `active: false` nos dois casos. A defesa é a validação da assinatura com a chave do JWKS e uma lista fixa de algoritmos, que recusa o `none`. Uma API que lesse os papéis sem validar a assinatura teria um controle de acesso quebrado. Isso é a CWE-347 e as categorias A07 e A01 da OWASP."

### Slide 10: C2, C3 e C5

[Gustavo · cerca de 1 min 15 s]

**FALA**

"No C2 reusamos o `code`: a segunda troca é recusada com `invalid_grant`, e o Keycloak ainda revoga o token que tinha sido emitido com aquele `code`. No C3 simulamos a interceptação do `code` e tentamos trocá-lo com o verifier errado e sem verifier; os dois falham, porque o PKCE exige o verifier correto. No C5 mostramos que o access token funciona de qualquer sessão, porque é um bearer token; depois encerramos a sessão por logout e, a partir daí, a introspecção responde false, o `userinfo` dá 401 e o refresh falha. A lição é que validar só localmente deixaria o token roubado valer até expirar, por isso tempo de vida curto e introspecção importam."

### Slide 11: C6 e C7

[Gustavo · cerca de 1 min]

**FALA**

"No C6 trocamos o `redirect_uri` por um endereço de atacante: o Keycloak recusa, porque compara com a URI exata cadastrada; ao testar temporariamente um curinga, o `code` foi redirecionado para esse endereço. No C7 ligamos a detecção de força bruta e tentamos seis senhas erradas seguidas: depois de cinco falhas a conta é bloqueada, e aí até a senha certa é recusada, com a mesma mensagem genérica. A mensagem genérica reduz a informação disponível para enumerar usuários. O bloqueio é defesa, mas também pode ser usado para negar serviço a contas alheias, e a RFC 9700 desaconselha o login por senha direta, o ROPC."

### Slide 12: MFA, níveis 1 e 2

[João Victor · cerca de 1 min · demonstração]

**FALA**

"O desafio de MFA. No nível 1, a carla recebe a ação de configurar o OTP na origem, e nos logins seguintes o provedor pede o código após a senha. No nível 2, em vez de configurar usuário por usuário, criamos um fluxo condicional que exige o OTP apenas para quem tem o papel docentes. Assim, demonstrando ao vivo: a ana, que é discente, entra só com a senha; a carla, que é docente, precisa do OTP. A MFA acontece na origem, que é quem detém a credencial e o segundo fator."

### Slide 13: MFA, nível 3 e o token

[João Victor · cerca de 1 min]

**FALA**

"O nível 3 pergunta se a garantia de autenticação chega ao token. Sem ajuste, o `acr` do broker fica em 1 mesmo com MFA, então quem consome o token não sabe que houve segundo fator. Para resolver, mapeamos níveis de garantia na origem, de modo que o OTP leva a carla ao `acr` 2, e no broker importamos esse `acr` e o repassamos como o claim `acr_origem`. O resultado é direto: o token da ana traz `acr_origem` 1 e o da carla traz 2. Em uma federação, a MFA nasce na origem, mas a decisão de acesso é do broker e da API, então o sinal de que houve MFA precisa ser transportado de forma explícita até o token. Esses valores são definidos no laboratório e não demonstram, por si, conformidade com os níveis AAL do NIST."

### Slide 14: STRIDE e conceitos

[Gustavo · cerca de 40 s]

**FALA**

"Como ponte com o Trabalho 2, modelamos o fluxo federado com STRIDE, uma ameaça por categoria. Spoofing é o reuso do `code`, testado no C2 e C3. Tampering e Elevation são a adulteração do token e o `alg none`, testados no C1. Os eventos habilitados ajudam na rastreabilidade, mas não garantem não repúdio por si só. Information Disclosure é o excesso de dados federados, tratado pela minimização na Parte A. E Denial of Service é o bloqueio de contas, testado no C7."

### Slide 15: Conclusão

[João Victor · cerca de 30 s]

**FALA**

"Concluindo: construímos a federação, exercitamos os fluxos, confirmamos as defesas uma a uma e fizemos o token distinguir o login com e sem MFA. A principal limitação é que o laboratório usa HTTP; em produção o TLS é obrigatório, além de banco externo, alta disponibilidade e gestão de segredos. A lição que fica é que, em uma federação, a identidade é reemitida pelo broker, e cada decisão de confiança, de audiência e de tempo de vida afeta diretamente a segurança do acesso. Obrigado, estamos à disposição para as perguntas."

## Perguntas prováveis da banca e respostas

- **Quem assina o token que o curl recebe?** O broker. O `iss` e o `kid` são do realm `portal`. O broker valida a identidade da origem e reemite tokens próprios.
- **Por que o `api-notas` precisa estar na audiência?** Porque a introspecção do Keycloak só responde `active: true` quando o cliente que pergunta está no `aud` do token. É a regra de audiência: um token emitido para outro destinatário não é aceito.
- **PKCE, state e nonce impedem o quê?** PKCE impede a troca de um `code` interceptado; o state impede o CSRF no retorno; o nonce impede o replay do ID token.
- **Por que `email_verified` fica false no broker?** Porque Trust Email está desligado; sem confiar na origem, o broker trata o e-mail como não verificado.
- **Como o vínculo vira papel?** O mapeador `docente-vira-gestor`, do tipo Claim to Role, converte `vinculo=docente` no papel `gestor`. A decisão de autorização é do broker.
- **O `acr` do broker muda com MFA?** Não por padrão: fica 1. Por isso importamos o `acr` da origem e o repassamos como `acr_origem`, que vale 1 para a ana e 2 para a carla.
- **Validação local ou introspecção?** Local é rápida mas não vê revogação; introspecção vê a revogação na hora, ao custo de uma chamada. Em produção, tempo de vida curto, introspecção e rotação de refresh reduzem o risco de token roubado.
- **E o TLS?** O laboratório usa HTTP para simplificar. Em produção o TLS é obrigatório, porque os tokens são bearer e trafegam credenciais.
