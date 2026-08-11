"use strict";

/* ==========================================================================
   Configurações
   ========================================================================== */

const CHAVE_CARRINHO = "florDePequiCarrinho";
const CHAVE_CLIENTE = "florDePequiCliente";
const CHAVE_VENDEDORA_ORIGEM = "florDePequiVendedoraOrigem";

const VENDEDORAS_VALIDAS = Object.freeze({
    kesia: "kesia",
    ludymilla: "ludymilla",
    ludy: "ludymilla",
    ana: "ana"
});

const ARQUIVO_PRODUTOS = "dados/produtos.json";
const URL_ATENDIMENTO = "https://flordepequi.com.br/atendimento";

const QUANTIDADE_POR_LOTE = 12;
const TEMPO_ESPERA_BUSCA = 180;

/*
 * Até este limite as cores/variações aparecem como botões.
 * Acima dele usamos um <select> compacto.
 */
const LIMITE_VARIACOES_EM_BOTOES = 4;
const QUANTIDADE_IMAGENS_EAGER = 2;
const POSICAO_IMAGEM_PRIORITARIA = 1;
const PEDIDO_MINIMO_REVENDA = 6;

/*
 * Convenção criada pelo gestor na Fase 4A.
 *
 * Exemplo:
 * produto-w480.webp
 * produto-w768.webp
 * produto-w1200.webp
 *
 * O produtos.json continua apontando somente para a maior versão.
 */
const LARGURAS_IMAGENS_RESPONSIVAS = Object.freeze([
    480,
    768,
    1200
]);

/*
 * Estes valores acompanham a grade definida no CSS consolidado.
 * O navegador usa essa informação para escolher a menor imagem
 * adequada antes de iniciar o download.
 */
const SIZES_IMAGEM_CARD = [
    "(min-width: 1232px) 284px",
    "(min-width: 1180px) calc((100vw - 98px) / 4)",
    "(min-width: 900px) calc((100vw - 72px) / 3)",
    "(min-width: 640px) calc((100vw - 50px) / 2)",
    "calc(100vw - 24px)"
].join(", ");

const SIZES_IMAGEM_CARRINHO =
    "(max-width: 639px) 82px, 100px";

let produtosDoCatalogo = [];
let produtosFiltrados = [];
let quantidadeRenderizada = 0;
const cacheCardsProdutos = new Map();
let tempoNotificacao = null;
let tempoBusca = null;

const memoriaLocal = {};
const memoriaSessao = {};


/* ==========================================================================
   Inicialização
   ========================================================================== */

document.addEventListener("DOMContentLoaded", iniciarAplicacao);

window.addEventListener(
    "pageshow",
    function () {
        atualizarContadoresCarrinho();

        if (
            obterPaginaAtual() === "carrinho" &&
            document.getElementById(
                "itens-carrinho"
            )
        ) {
            renderizarCarrinho();
        }
    }
);

window.addEventListener("storage", function (evento) {
    if (evento.key !== CHAVE_CARRINHO) {
        return;
    }

    atualizarContadoresCarrinho();

    if (
        obterPaginaAtual() === "carrinho" &&
        document.getElementById("itens-carrinho")
    ) {
        renderizarCarrinho();
    }
});


function iniciarAplicacao() {
    configurarVendedoraOrigem();
    atualizarContadoresCarrinho();

    const paginaAtual = obterPaginaAtual();

    if (paginaAtual === "catalogo") {
        iniciarCatalogo();
        return;
    }

    if (paginaAtual === "carrinho") {
        iniciarPaginaCarrinho();
    }
}


function obterPaginaAtual() {
    return document.body.getAttribute("data-page") || "";
}


/* ==========================================================================
   Vendedora de origem
   ========================================================================== */

function configurarVendedoraOrigem() {
    const vendedoraDaUrl = normalizarIdentificadorVendedora(
        obterParametroUrl("vendedora")
    );

    if (vendedoraDaUrl) {
        salvarVendedoraOrigem(vendedoraDaUrl);
    } else if (obterPaginaAtual() === "catalogo") {
        /*
         * O link geral do catálogo não deve reaproveitar
         * uma vendedora salva de uma visita anterior.
         */
        limparVendedoraOrigem();
    }

    const vendedoraOrigem = obterVendedoraOrigem();

    if (!vendedoraOrigem) {
        return;
    }

    atualizarLinksInternosComVendedora(vendedoraOrigem);
    atualizarLinksAtendimentoComVendedora(vendedoraOrigem);
}


function salvarVendedoraOrigem(vendedora) {
    gravarArmazenamento(
        "session",
        CHAVE_VENDEDORA_ORIGEM,
        vendedora
    );

    gravarArmazenamento(
        "local",
        CHAVE_VENDEDORA_ORIGEM,
        vendedora
    );
}


function limparVendedoraOrigem() {
    removerArmazenamento(
        "session",
        CHAVE_VENDEDORA_ORIGEM
    );

    removerArmazenamento(
        "local",
        CHAVE_VENDEDORA_ORIGEM
    );
}


function obterVendedoraOrigem() {
    const vendedoraDaUrl = normalizarIdentificadorVendedora(
        obterParametroUrl("vendedora")
    );

    if (vendedoraDaUrl) {
        return vendedoraDaUrl;
    }

    const vendedoraDaSessao = normalizarIdentificadorVendedora(
        lerArmazenamento(
            "session",
            CHAVE_VENDEDORA_ORIGEM
        )
    );

    if (vendedoraDaSessao) {
        return vendedoraDaSessao;
    }

    return normalizarIdentificadorVendedora(
        lerArmazenamento(
            "local",
            CHAVE_VENDEDORA_ORIGEM
        )
    );
}


function obterParametroUrl(nome) {
    try {
        return new URLSearchParams(
            window.location.search
        ).get(nome) || "";
    } catch (erro) {
        return "";
    }
}


function normalizarIdentificadorVendedora(valor) {
    const identificador = normalizarTexto(valor)
        .replace(/[^a-z0-9_-]/g, "")
        .slice(0, 40);

    return Object.prototype.hasOwnProperty.call(
        VENDEDORAS_VALIDAS,
        identificador
    )
        ? VENDEDORAS_VALIDAS[identificador]
        : "";
}


function atualizarLinksInternosComVendedora(vendedora) {
    const links = document.querySelectorAll(
        "a[href], [data-link-interno]"
    );

    links.forEach(function (link) {
        const hrefOriginal =
            link.getAttribute("href") || "";

        if (
            !hrefOriginal ||
            hrefOriginal.charAt(0) === "#" ||
            /^(https?:|mailto:|tel:|javascript:)/i.test(
                hrefOriginal
            )
        ) {
            return;
        }

        const ehLinkDoCatalogo =
            hrefOriginal.indexOf("index.html") !== -1 ||
            hrefOriginal.indexOf("carrinho.html") !== -1 ||
            hrefOriginal === "./" ||
            hrefOriginal === ".";

        if (!ehLinkDoCatalogo) {
            return;
        }

        link.setAttribute(
            "href",
            adicionarParametroUrl(
                hrefOriginal,
                "vendedora",
                vendedora
            )
        );
    });
}


function atualizarLinksAtendimentoComVendedora(
    vendedora
) {
    const links = document.querySelectorAll(
        'a[href^="' + URL_ATENDIMENTO + '"]'
    );

    links.forEach(function (link) {
        const hrefOriginal =
            link.getAttribute("href") || "";

        link.setAttribute(
            "href",
            adicionarParametroUrl(
                hrefOriginal,
                "vendedora",
                vendedora
            )
        );
    });
}


function adicionarParametroUrl(
    endereco,
    nome,
    valor
) {
    const partesHash = endereco.split("#");
    const semHash = partesHash.shift();
    const hash = partesHash.length
        ? "#" + partesHash.join("#")
        : "";

    const partesConsulta = semHash.split("?");
    const caminho = partesConsulta.shift();
    const consulta = partesConsulta.join("?");

    const parametros = new URLSearchParams(
        consulta || ""
    );

    parametros.set(nome, valor);

    const novaConsulta = parametros.toString();

    return (
        caminho +
        (novaConsulta ? "?" + novaConsulta : "") +
        hash
    );
}


/* ==========================================================================
   Catálogo
   ========================================================================== */

function iniciarCatalogo() {
    configurarFiltros();
    configurarBotaoCarregarMais();

    carregarArquivoJson(ARQUIVO_PRODUTOS)
        .then(function (dados) {
            if (!Array.isArray(dados)) {
                throw new Error(
                    "O arquivo produtos.json precisa conter uma lista de produtos."
                );
            }

            produtosDoCatalogo = dados
                .map(normalizarProduto)
                .filter(function (produto) {
                    return Boolean(
                        produto.id &&
                        produto.nome
                    );
                });

            cacheCardsProdutos.clear();

            preencherLinhas(
                produtosDoCatalogo
            );

            preencherCategorias(
                produtosDoCatalogo
            );

            aplicarFiltros();
        })
        .catch(function (erro) {
            if (
                window.console &&
                typeof console.error === "function"
            ) {
                console.error(erro);
            }

            mostrarErroCatalogo(
                "Não foi possível carregar os produtos neste momento. " +
                "Verifique sua conexão e tente atualizar a página."
            );
        });
}


async function carregarArquivoJson(caminho) {
    const resposta = await window.fetch(
        caminho,
        {
            cache: "no-cache"
        }
    );

    if (!resposta.ok) {
        throw new Error(
            "Não foi possível carregar os produtos. Código: " +
            resposta.status
        );
    }

    return resposta.json();
}


function mostrarErroCatalogo(mensagem) {
    const statusCatalogo =
        document.getElementById(
            "status-catalogo"
        );

    if (!statusCatalogo) {
        return;
    }

    statusCatalogo.className =
        "status-catalogo erro";

    statusCatalogo.textContent =
        mensagem;

    atualizarAreaCarregarMais(false);
}


/* ==========================================================================
   Normalização e leitura do modelo
   ========================================================================== */

function normalizarProduto(produtoOriginal) {
    const produto =
        produtoOriginal || {};

    const opcoesOriginais =
        Array.isArray(produto.opcoesVisuais)
            ? produto.opcoesVisuais
            : [];

    const variacoesOriginais =
        Array.isArray(produto.variacoes)
            ? produto.variacoes
            : [];

    const opcoesVisuais = [];
    const idsVisuais = new Set();

    opcoesOriginais.forEach(function (
        opcaoOriginal
    ) {
        opcaoOriginal =
            opcaoOriginal || {};

        const idVisual =
            textoSeguro(
                opcaoOriginal.id
            ).trim();

        const cor =
            textoSeguro(
                opcaoOriginal.cor
            ).trim();

        const tipo =
            textoSeguro(
                opcaoOriginal.tipo
            ).trim();

        const imagem =
            textoSeguro(
                opcaoOriginal.imagem
            ).trim();

        if (
            !idVisual ||
            !cor ||
            !imagem ||
            idsVisuais.has(idVisual)
        ) {
            return;
        }

        idsVisuais.add(idVisual);

        opcoesVisuais.push({
            id: idVisual,
            cor: cor,
            tipo: tipo,
            imagem: imagem
        });
    });

    const variacoes = variacoesOriginais
        .map(function (variacaoOriginal) {
            variacaoOriginal =
                variacaoOriginal || {};

            return {
                sku: textoSeguro(
                    variacaoOriginal.sku
                ).trim(),

                opcaoVisual: textoSeguro(
                    variacaoOriginal.opcaoVisual
                ).trim(),

                tamanho: textoSeguro(
                    variacaoOriginal.tamanho
                ).trim(),

                disponivel:
                    variacaoOriginal.disponivel !== false
            };
        })
        .filter(function (variacao) {
            return Boolean(
                variacao.sku &&
                variacao.opcaoVisual &&
                variacao.tamanho &&
                idsVisuais.has(
                    variacao.opcaoVisual
                )
            );
        });

    return {
        id: textoSeguro(
            produto.id
        ).trim(),

        codigo: textoSeguro(
            produto.codigo
        ).trim(),

        nome: textoSeguro(
            produto.nome
        ).trim(),

        categoria: textoSeguro(
            produto.categoria || "Outros"
        ).trim(),

        linha: textoSeguro(
            produto.linha || "Conforte"
        ).trim(),

        descricao: textoSeguro(
            produto.descricao
        ).trim(),

        composicao: textoSeguro(
            produto.composicao
        ).trim(),

        destaque:
            Boolean(produto.destaque),

        opcoesVisuais:
            opcoesVisuais,

        variacoes:
            variacoes
    };
}


function obterOpcaoVisual(
    produto,
    idOpcaoVisual
) {
    if (
        !produto ||
        !Array.isArray(
            produto.opcoesVisuais
        )
    ) {
        return null;
    }

    return (
        produto.opcoesVisuais.find(
            function (opcao) {
                return (
                    opcao &&
                    textoSeguro(opcao.id) ===
                    textoSeguro(
                        idOpcaoVisual
                    )
                );
            }
        ) || null
    );
}


function criarRotuloOpcaoVisual(opcao) {
    if (!opcao) {
        return "";
    }

    const cor =
        textoSeguro(opcao.cor).trim();

    const tipo =
        textoSeguro(opcao.tipo).trim();
    return tipo
        ? cor + " · " + tipo
        : cor;
}


function obterVariacoesDaOpcaoVisual(
    produto,
    idOpcaoVisual,
    somenteDisponiveis
) {
    if (
        !produto ||
        !Array.isArray(produto.variacoes)
    ) {
        return [];
    }

    return produto.variacoes.filter(
        function (variacao) {
            if (
                !variacao ||
                textoSeguro(
                    variacao.opcaoVisual
                ) !==
                textoSeguro(
                    idOpcaoVisual
                )
            ) {
                return false;
            }

            if (
                somenteDisponiveis &&
                variacao.disponivel === false
            ) {
                return false;
            }

            return true;
        }
    );
}


function obterPrimeiraOpcaoVisualDisponivel(
    produto
) {
    if (
        !produto ||
        !Array.isArray(
            produto.opcoesVisuais
        )
    ) {
        return null;
    }

    const opcaoDisponivel =
        produto.opcoesVisuais.find(
            function (opcao) {
                return (
                    obterVariacoesDaOpcaoVisual(
                        produto,
                        opcao.id,
                        true
                    ).length > 0
                );
            }
        );

    return (
        opcaoDisponivel ||
        produto.opcoesVisuais[0] ||
        null
    );
}


function obterVariacaoSelecionada(
    produto,
    idOpcaoVisual,
    tamanho
) {
    if (
        !produto ||
        !Array.isArray(produto.variacoes)
    ) {
        return null;
    }

    return (
        produto.variacoes.find(
            function (variacao) {
                return (
                    variacao &&
                    variacao.disponivel !== false &&
                    textoSeguro(
                        variacao.opcaoVisual
                    ) ===
                    textoSeguro(
                        idOpcaoVisual
                    ) &&
                    textoSeguro(
                        variacao.tamanho
                    ) ===
                    textoSeguro(
                        tamanho
                    )
                );
            }
        ) || null
    );
}


function obterTextoBuscaProduto(produto) {
    const termos = [
        produto.id,
        produto.codigo,
        produto.nome,
        produto.linha,
        produto.categoria,
        produto.descricao,
        produto.composicao
    ];

    produto.opcoesVisuais.forEach(
        function (opcao) {
            termos.push(
                opcao.id,
                opcao.cor,
                opcao.tipo
            );
        }
    );

    produto.variacoes.forEach(
        function (variacao) {
            termos.push(
                variacao.sku,
                variacao.tamanho
            );
        }
    );

    return normalizarTexto(
        termos.join(" ")
    );
}


/* ==========================================================================
   Filtros e paginação
   ========================================================================== */

function configurarFiltros() {
    const campoBusca =
        document.getElementById("busca");

    const campoLinha =
        document.getElementById("linha");

    const campoCategoria =
        document.getElementById(
            "categoria"
        );

    if (campoBusca) {
        campoBusca.addEventListener(
            "input",
            function () {
                window.clearTimeout(
                    tempoBusca
                );

                tempoBusca =
                    window.setTimeout(
                        aplicarFiltros,
                        TEMPO_ESPERA_BUSCA
                    );
            }
        );
    }

    if (campoLinha) {
        campoLinha.addEventListener(
            "change",
            aplicarFiltros
        );
    }

    if (campoCategoria) {
        campoCategoria.addEventListener(
            "change",
            aplicarFiltros
        );
    }
}


function configurarBotaoCarregarMais() {
    const botao =
        document.getElementById(
            "carregar-mais"
        );

    if (!botao) {
        return;
    }

    botao.addEventListener(
        "click",
        renderizarProximoLote
    );
}


function preencherLinhas(produtos) {
    preencherSelectFiltro(
        "linha",
        produtos.map(function (produto) {
            return (
                produto.linha ||
                "Conforte"
            );
        })
    );
}


function preencherCategorias(produtos) {
    preencherSelectFiltro(
        "categoria",
        produtos.map(function (produto) {
            return produto.categoria;
        })
    );
}


function preencherSelectFiltro(
    idCampo,
    valores
) {
    const campo =
        document.getElementById(idCampo);

    if (!campo) {
        return;
    }

    while (
        campo.options.length > 1
    ) {
        campo.remove(1);
    }

    const unicos = Array.from(
        new Set(
            valores
                .map(function (valor) {
                    return textoSeguro(
                        valor
                    ).trim();
                })
                .filter(Boolean)
        )
    ).sort(function (a, b) {
        return a.localeCompare(
            b,
            "pt-BR"
        );
    });

    const fragmento =
        document.createDocumentFragment();

    unicos.forEach(function (valor) {
        const opcao =
            document.createElement(
                "option"
            );

        opcao.value = valor;
        opcao.textContent = valor;

        fragmento.appendChild(opcao);
    });

    campo.appendChild(fragmento);
}


function aplicarFiltros() {
    const campoBusca =
        document.getElementById("busca");

    const campoLinha =
        document.getElementById("linha");

    const campoCategoria =
        document.getElementById(
            "categoria"
        );

    const textoBuscado =
        normalizarTexto(
            campoBusca
                ? campoBusca.value
                : ""
        );

    const linha =
        campoLinha
            ? campoLinha.value
            : "";

    const categoria =
        campoCategoria
            ? campoCategoria.value
            : "";

    produtosFiltrados =
        produtosDoCatalogo.filter(
            function (produto) {
                const correspondeBusca =
                    !textoBuscado ||
                    obterTextoBuscaProduto(
                        produto
                    ).indexOf(
                        textoBuscado
                    ) !== -1;

                const correspondeLinha =
                    !linha ||
                    produto.linha === linha;

                const correspondeCategoria =
                    !categoria ||
                    produto.categoria ===
                    categoria;

                return (
                    correspondeBusca &&
                    correspondeLinha &&
                    correspondeCategoria
                );
            }
        );

    quantidadeRenderizada = 0;

    const listaProdutos =
        document.getElementById(
            "lista-produtos"
        );

    if (listaProdutos) {
        listaProdutos.innerHTML = "";
    }

    if (
        produtosFiltrados.length === 0
    ) {
        atualizarStatusCatalogo();
        atualizarAreaCarregarMais(
            false
        );
        return;
    }

    renderizarProximoLote();
}


function renderizarProximoLote() {
    const listaProdutos =
        document.getElementById(
            "lista-produtos"
        );

    if (!listaProdutos) {
        return;
    }

    const existeBotaoCarregarMais =
        Boolean(
            document.getElementById(
                "carregar-mais"
            )
        );

    const tamanhoDoLote =
        existeBotaoCarregarMais
            ? QUANTIDADE_POR_LOTE
            : produtosFiltrados.length;

    const inicio =
        quantidadeRenderizada;

    const fim = Math.min(
        inicio + tamanhoDoLote,
        produtosFiltrados.length
    );

    const fragmento =
        document.createDocumentFragment();

    for (
        let i = inicio;
        i < fim;
        i += 1
    ) {
        fragmento.appendChild(
            obterOuCriarCardProduto(
                produtosFiltrados[i],
                i + 1
            )
        );
    }

    listaProdutos.appendChild(
        fragmento
    );

    quantidadeRenderizada = fim;

    atualizarStatusCatalogo();

    atualizarAreaCarregarMais(
        quantidadeRenderizada <
        produtosFiltrados.length
    );
}


function atualizarStatusCatalogo() {
    const statusCatalogo =
        document.getElementById(
            "status-catalogo"
        );

    if (!statusCatalogo) {
        return;
    }

    statusCatalogo.className =
        "status-catalogo";

    if (
        produtosFiltrados.length === 0
    ) {
        statusCatalogo.textContent =
            "Nenhum produto encontrado com esses filtros.";
        return;
    }

    statusCatalogo.textContent =
        "Mostrando " +
        quantidadeRenderizada +
        " de " +
        produtosFiltrados.length +
        " produto(s).";
}


function atualizarAreaCarregarMais(
    mostrar
) {
    const area =
        document.getElementById(
            "area-carregar-mais"
        );

    if (!area) {
        return;
    }

    area.hidden = !mostrar;
}


/* ==========================================================================
   Controles visuais do card
   ========================================================================== */

function criarControleOpcoesVisuais(
    produto,
    idSelecionado
) {
    const opcoes =
        produto.opcoesVisuais || [];

    if (
        opcoes.length >
        LIMITE_VARIACOES_EM_BOTOES
    ) {
        return criarSelectOpcoesVisuais(
            produto,
            idSelecionado
        );
    }

    return criarBotoesOpcoesVisuais(
        produto,
        idSelecionado
    );
}


function criarSelectOpcoesVisuais(
    produto,
    idSelecionado
) {
    const opcoes = produto.opcoesVisuais
        .map(function (opcao) {
            const disponiveis =
                obterVariacoesDaOpcaoVisual(
                    produto,
                    opcao.id,
                    true
                );

            const desabilitada =
                disponiveis.length === 0;

            return (
                '<option value="' +
                escaparHtml(opcao.id) +
                '"' +
                (
                    opcao.id ===
                        idSelecionado
                        ? " selected"
                        : ""
                ) +
                (
                    desabilitada
                        ? " disabled"
                        : ""
                ) +
                ">" +
                escaparHtml(
                    criarRotuloOpcaoVisual(
                        opcao
                    )
                ) +
                (
                    desabilitada
                        ? " — indisponível"
                        : ""
                ) +
                "</option>"
            );
        })
        .join("");

    return (
        '<select class="selecao-variacao-compacta"' +
        ' aria-label="Escolha a cor ou variação">' +
        opcoes +
        "</select>"
    );
}


function criarBotoesOpcoesVisuais(
    produto,
    idSelecionado
) {
    return produto.opcoesVisuais
        .map(function (opcao) {
            const disponiveis =
                obterVariacoesDaOpcaoVisual(
                    produto,
                    opcao.id,
                    true
                );

            const ativa =
                opcao.id === idSelecionado;

            const desabilitada =
                disponiveis.length === 0;

            return (
                '<button type="button"' +
                ' class="botao-variacao-visual' +
                (ativa ? " ativo" : "") +
                '"' +
                ' data-opcao-visual="' +
                escaparHtml(opcao.id) +
                '"' +
                ' aria-pressed="' +
                (ativa ? "true" : "false") +
                '"' +
                (
                    desabilitada
                        ? ' disabled aria-disabled="true"'
                        : ""
                ) +
                ' title="' + escaparHtml(
                    criarRotuloOpcaoVisual(
                        opcao
                    )
                ) +
                '">' +
                escaparHtml(
                    criarRotuloOpcaoVisual(
                        opcao
                    )
                ) +
                "</button>"
            );
        })
        .join("");
}


function marcarOpcaoVisualAtiva(
    container,
    idOpcaoVisual
) {
    const select =
        container.querySelector(
            ".selecao-variacao-compacta"
        );

    if (select) {
        select.value =
            idOpcaoVisual;
    }

    container
        .querySelectorAll(
            ".botao-variacao-visual"
        )
        .forEach(function (botao) {
            const ativa =
                botao.getAttribute(
                    "data-opcao-visual"
                ) === idOpcaoVisual;

            botao.classList.toggle(
                "ativo",
                ativa
            );

            botao.setAttribute(
                "aria-pressed",
                ativa
                    ? "true"
                    : "false"
            );
        });
}


function renderizarBotoesTamanho(
    container,
    produto,
    idOpcaoVisual,
    tamanhoPreferido
) {
    container.innerHTML = "";

    const variacoes =
        obterVariacoesDaOpcaoVisual(
            produto,
            idOpcaoVisual,
            false
        );

    const disponiveis =
        variacoes.filter(
            function (variacao) {
                return (
                    variacao.disponivel !==
                    false
                );
            }
        );

    if (!variacoes.length) {
        const aviso =
            document.createElement(
                "span"
            );

        aviso.className =
            "tamanhos-indisponiveis";

        aviso.textContent =
            "Nenhum tamanho disponível";

        container.appendChild(aviso);

        return null;
    }

    let selecionada =
        disponiveis.find(
            function (variacao) {
                return (
                    tamanhoPreferido &&
                    variacao.tamanho ===
                    tamanhoPreferido
                );
            }
        ) ||
        disponiveis[0] ||
        null;

    const fragmento =
        document.createDocumentFragment();

    variacoes.forEach(function (
        variacao
    ) {
        const botao =
            document.createElement(
                "button"
            );

        const disponivel =
            variacao.disponivel !== false;

        const ativo =
            Boolean(
                selecionada &&
                selecionada.sku ===
                variacao.sku
            );

        botao.type = "button";

        botao.className =
            "botao-tamanho" +
            (ativo ? " ativo" : "");

        botao.textContent =
            variacao.tamanho;

        botao.setAttribute(
            "data-tamanho",
            variacao.tamanho
        );

        botao.setAttribute(
            "aria-pressed",
            ativo ? "true" : "false"
        );

        botao.title =
            disponivel
                ? "Selecionar tamanho " +
                variacao.tamanho
                : "Tamanho " +
                variacao.tamanho +
                " indisponível";

        if (!disponivel) {
            botao.disabled = true;

            botao.setAttribute(
                "aria-disabled",
                "true"
            );
        }

        fragmento.appendChild(botao);
    });

    container.appendChild(fragmento);

    return selecionada;
}


function marcarTamanhoAtivo(
    container,
    tamanho
) {
    container
        .querySelectorAll(
            ".botao-tamanho"
        )
        .forEach(function (botao) {
            const ativo =
                !botao.disabled &&
                botao.getAttribute(
                    "data-tamanho"
                ) === tamanho;

            botao.classList.toggle(
                "ativo",
                ativo
            );

            botao.setAttribute(
                "aria-pressed",
                ativo
                    ? "true"
                    : "false"
            );
        });
}


function atualizarQuantidadeCard(
    campo,
    valor
) {
    const quantidade =
        limitarQuantidade(valor);

    campo.value = quantidade;

    return quantidade;
}


/* ==========================================================================
   Imagens responsivas
   ========================================================================== */
function obterPoliticaCarregamentoImagemCard(
    posicao
) {
    const numeroPosicao =
        Number(posicao);

    const ehPrimeiraImagem =
        numeroPosicao ===
        POSICAO_IMAGEM_PRIORITARIA;

    const deveCarregarImediatamente =
        numeroPosicao >= 1 &&
        numeroPosicao <=
        QUANTIDADE_IMAGENS_EAGER;

    return {
        loading:
            deveCarregarImediatamente
                ? "eager"
                : "lazy",

        fetchpriority:
            ehPrimeiraImagem
                ? "high"
                : "auto"
    };
}

function obterDadosImagemResponsiva(caminhoOriginal) {
    const caminho =
        textoSeguro(caminhoOriginal).trim();

    const resultado = {
        src: caminho,
        srcset: "",
        responsiva: false,
        larguras: []
    };

    if (!caminho) {
        return resultado;
    }

    /*
     * Imagens legadas continuam funcionando sem srcset.
     * Apenas nomes terminados em -wNUMERO.webp pertencem
     * à convenção responsiva criada na Fase 4A.
     */
    const correspondencia = caminho.match(
        /^(.*)-w(\d+)(\.webp)([?#].*)?$/i
    );

    if (!correspondencia) {
        return resultado;
    }

    const base = correspondencia[1];
    const extensao = correspondencia[3];
    const sufixoUrl = correspondencia[4] || "";
    const larguraPrincipal = parseInt(
        correspondencia[2],
        10
    );

    if (
        !Number.isFinite(larguraPrincipal) ||
        larguraPrincipal < 1
    ) {
        return resultado;
    }

    const larguras = LARGURAS_IMAGENS_RESPONSIVAS
        .filter(function (largura) {
            return largura <= larguraPrincipal;
        });

    /*
     * Fotografias de origem menores que 1200px podem gerar,
     * por exemplo, 480 / 768 / 1000. Por isso a largura
     * principal também entra explicitamente na lista.
     */
    larguras.push(larguraPrincipal);

    const largurasUnicas = Array.from(
        new Set(larguras)
    ).sort(function (a, b) {
        return a - b;
    });

    resultado.larguras = largurasUnicas;

    if (largurasUnicas.length < 2) {
        return resultado;
    }

    resultado.srcset = largurasUnicas
        .map(function (largura) {
            const candidato =
                base +
                "-w" +
                largura +
                extensao +
                sufixoUrl;

            return (
                codificarUrlParaSrcset(candidato) +
                " " +
                largura +
                "w"
            );
        })
        .join(", ");

    resultado.responsiva = true;

    return resultado;
}


function codificarUrlParaSrcset(caminho) {
    try {
        /*
         * srcset usa espaços e vírgulas como separadores.
         * Os nomes atuais das imagens possuem espaços, então
         * eles precisam ser codificados para o atributo ser válido.
         */
        return encodeURI(caminho)
            .replace(/,/g, "%2C");
    } catch (erro) {
        return textoSeguro(caminho)
            .replace(/\s/g, "%20")
            .replace(/,/g, "%2C");
    }
}


function criarAtributosImagemResponsiva(
    caminho,
    sizes
) {
    const dados =
        obterDadosImagemResponsiva(caminho);

    let atributos =
        ' src="' +
        escaparHtml(dados.src) +
        '"';

    if (!dados.srcset) {
        return atributos;
    }

    atributos +=
        ' srcset="' +
        escaparHtml(dados.srcset) +
        '"';

    atributos +=
        ' sizes="' +
        escaparHtml(sizes || "100vw") +
        '"';

    return atributos;
}


function aplicarImagemResponsiva(
    elemento,
    caminho,
    alt,
    sizes
) {
    if (!elemento) {
        return;
    }

    const dados =
        obterDadosImagemResponsiva(caminho);

    elemento.dataset.usandoFallbackImagem =
        "false";

    elemento.alt =
        textoSeguro(alt);

    /*
     * Remove primeiro o conjunto anterior. Isso é essencial
     * quando a cliente muda de cor: nunca podemos deixar o
     * srcset da cor anterior competindo com o novo src.
     */
    elemento.removeAttribute("srcset");
    elemento.removeAttribute("sizes");

    if (dados.srcset) {
        elemento.setAttribute(
            "sizes",
            sizes || "100vw"
        );

        elemento.setAttribute(
            "srcset",
            dados.srcset
        );
    }

    elemento.setAttribute(
        "src",
        dados.src ||
        criarImagemSubstituta(alt)
    );
}


function configurarFallbackImagem(
    elemento,
    nomeProduto
) {
    if (!elemento) {
        return;
    }

    elemento.addEventListener(
        "error",
        function () {
            if (
                elemento.dataset.usandoFallbackImagem ===
                "true"
            ) {
                return;
            }

            elemento.dataset.usandoFallbackImagem =
                "true";

            /*
             * Sem remover srcset o navegador poderia continuar
             * tentando uma variante inválida em vez do placeholder.
             */
            elemento.removeAttribute("srcset");
            elemento.removeAttribute("sizes");

            elemento.src =
                criarImagemSubstituta(
                    nomeProduto
                );
        }
    );
}


/* ==========================================================================
   Card do produto
   ========================================================================== */

function obterOuCriarCardProduto(
    produto,
    posicao
) {
    const chave =
        textoSeguro(
            produto.id
        ).trim();

    let card =
        cacheCardsProdutos.get(
            chave
        );

    if (!card) {
        card =
            criarCardProduto(
                produto,
                posicao
            );

        cacheCardsProdutos.set(
            chave,
            card
        );

        return card;
    }

    card.setAttribute(
        "data-posicao",
        String(posicao)
    );

    const imagem =
        card.querySelector(
            ".produto-imagem img"
        );

    if (imagem) {
        const politicaImagem =
            obterPoliticaCarregamentoImagemCard(
                posicao
            );

        imagem.setAttribute(
            "loading",
            politicaImagem.loading
        );

        imagem.setAttribute(
            "fetchpriority",
            politicaImagem.fetchpriority
        );
    }

    return card;
}

function criarCardProduto(
    produto,
    posicao
) {
    const card =
        document.createElement(
            "article"
        );

    card.className =
        "card-produto";

    card.setAttribute(
        "data-posicao",
        String(posicao)
    );

    const opcaoInicial =
        obterPrimeiraOpcaoVisualDisponivel(
            produto
        );

    const idVisualInicial =
        opcaoInicial
            ? opcaoInicial.id
            : "";

    const variacoesIniciais =
        obterVariacoesDaOpcaoVisual(
            produto,
            idVisualInicial,
            true
        );

    const variacaoInicial =
        variacoesIniciais[0] ||
        null;

    const tamanhoInicial =
        variacaoInicial
            ? variacaoInicial.tamanho
            : "";

    const imagemInicial =
        obterImagemProduto(
            produto,
            idVisualInicial
        );

    const atributosImagemInicial =
        criarAtributosImagemResponsiva(
            imagemInicial,
            SIZES_IMAGEM_CARD
        );

    const politicaImagem =
        obterPoliticaCarregamentoImagemCard(
            posicao
        );

    card.setAttribute(
        "data-opcao-visual-ativa",
        idVisualInicial
    );

    card.setAttribute(
        "data-tamanho-ativo",
        tamanhoInicial
    );

    const selo =
        produto.destaque
            ? '<span class="selo-produto">Destaque</span>'
            : "";

    const descricao =
        produto.descricao
            ? '<p class="produto-descricao">' +
            escaparHtml(
                produto.descricao
            ) +
            "</p>"
            : "";

    const controleVisual =
        criarControleOpcoesVisuais(
            produto,
            idVisualInicial
        );

    card.innerHTML = [
        '<div class="produto-imagem">',
        '<img',
        atributosImagemInicial,
        ' alt="', escaparHtml(produto.nome), '"',
        ' loading="',
        escaparHtml(
            politicaImagem.loading
        ),
        '"',
        ' fetchpriority="',
        escaparHtml(
            politicaImagem.fetchpriority
        ),
        '"',
        ' decoding="async"',
        ' width="600"',
        ' height="800"',
        ">",
        selo,
        "</div>",

        '<div class="produto-conteudo">',

        '<div class="produto-meta">',
        '<span class="produto-linha produto-linha-',
        normalizarClasse(produto.linha),
        '">',
        "Linha ",
        escaparHtml(produto.linha),
        "</span>",

        '<span class="produto-categoria">',
        escaparHtml(produto.categoria),
        "</span>",
        "</div>",

        '<h3 class="produto-titulo">',
        escaparHtml(produto.nome),
        "</h3>",

        '<div class="produto-referencias">',
        '<span class="produto-codigo">',
        "Cód. ",
        escaparHtml(
            produto.codigo ||
            produto.id
        ),
        "</span>",

        '<span class="produto-sku">',
        variacaoInicial
            ? "SKU " +
            escaparHtml(
                variacaoInicial.sku
            )
            : "SKU indisponível",
        "</span>",
        "</div>",

        descricao,

        '<div class="produto-configuracao">',

        '<fieldset class="grupo-selecao-produto">',
        "<legend>Cor / variação</legend>",
        '<div class="lista-opcoes-visuais"',
        ' role="group"',
        ' aria-label="Escolha a cor ou variação">',
        controleVisual,
        "</div>",
        "</fieldset>",

        '<fieldset class="grupo-selecao-produto">',
        "<legend>Tamanho</legend>", '<div class="lista-tamanhos"',
        ' role="group"',
        ' aria-label="Escolha o tamanho">',
        "</div>",
        "</fieldset>",

        '<div class="grupo-quantidade-produto">',
        '<span class="rotulo-quantidade">',
        "Quantidade",
        "</span>",

        '<div class="quantidade-card"',
        ' role="group"',
        ' aria-label="Quantidade">',

        '<button type="button"',
        ' class="quantidade-card-menos"',
        ' aria-label="Diminuir quantidade">',
        "−",
        "</button>",

        '<input type="number"',
        ' class="selecao-quantidade"',
        ' value="1"',
        ' min="1"',
        ' max="999"',
        ' inputmode="numeric"',
        ' aria-label="Quantidade">',

        '<button type="button"',
        ' class="quantidade-card-mais"',
        ' aria-label="Aumentar quantidade">',
        "+",
        "</button>",
        "</div>",
        "</div>",
        "</div>",

        '<button type="button"',
        ' class="botao produto-adicionar"',
        variacaoInicial
            ? ""
            : " disabled",
        ">",
        variacaoInicial
            ? "Adicionar ao pedido"
            : "Indisponível",
        "</button>",
        "</div>"
    ].join("");

    const imagem =
        card.querySelector(
            ".produto-imagem img"
        );

    const listaVisuais =
        card.querySelector(
            ".lista-opcoes-visuais"
        );

    const listaTamanhos =
        card.querySelector(
            ".lista-tamanhos"
        );

    const campoQuantidade =
        card.querySelector(
            ".selecao-quantidade"
        );

    const botaoMenos =
        card.querySelector(
            ".quantidade-card-menos"
        );

    const botaoMais =
        card.querySelector(
            ".quantidade-card-mais"
        );

    const elementoSku =
        card.querySelector(
            ".produto-sku"
        );

    const botaoAdicionar =
        card.querySelector(
            ".produto-adicionar"
        );

    const variacaoAtiva =
        renderizarBotoesTamanho(
            listaTamanhos,
            produto,
            idVisualInicial,
            tamanhoInicial
        );

    atualizarEstadoVariacaoCard(
        card,
        elementoSku,
        botaoAdicionar,
        variacaoAtiva
    );

    configurarFallbackImagem(
        imagem,
        produto.nome
    );

    function aplicarOpcaoVisualNoCard(
        idOpcaoVisual
    ) {
        const opcao =
            obterOpcaoVisual(
                produto,
                idOpcaoVisual
            );

        if (!opcao) {
            return;
        }

        /*
         * Se o usuário escolheu M e muda de cor,
         * tentamos manter M se a nova cor também possuir M.
         */
        const tamanhoAtual =
            card.getAttribute(
                "data-tamanho-ativo"
            ) || "";

        marcarOpcaoVisualAtiva(
            listaVisuais,
            idOpcaoVisual
        );

        card.setAttribute(
            "data-opcao-visual-ativa",
            idOpcaoVisual
        );

        aplicarImagemResponsiva(
            imagem,
            obterImagemProduto(
                produto,
                idOpcaoVisual
            ),
            produto.nome +
            " - " +
            criarRotuloOpcaoVisual(
                opcao
            ),
            SIZES_IMAGEM_CARD
        );

        const novaVariacao =
            renderizarBotoesTamanho(
                listaTamanhos,
                produto,
                idOpcaoVisual,
                tamanhoAtual
            );

        atualizarEstadoVariacaoCard(
            card,
            elementoSku,
            botaoAdicionar,
            novaVariacao
        );
    }

    /*
     * Modo botões.
     */
    listaVisuais.addEventListener(
        "click",
        function (evento) {
            const botao =
                evento.target.closest(
                    ".botao-variacao-visual"
                );

            if (
                !botao ||
                botao.disabled ||
                !listaVisuais.contains(
                    botao
                )
            ) {
                return;
            }

            aplicarOpcaoVisualNoCard(
                botao.getAttribute(
                    "data-opcao-visual"
                ) || ""
            );
        }
    );

    /*
     * Modo dropdown, utilizado quando
     * o produto possui muitas cores/variações.
     */
    const seletorVariacaoCompacta =
        listaVisuais.querySelector(
            ".selecao-variacao-compacta"
        );

    if (seletorVariacaoCompacta) {
        seletorVariacaoCompacta
            .addEventListener(
                "change",
                function () {
                    aplicarOpcaoVisualNoCard(
                        seletorVariacaoCompacta.value
                    );
                }
            );
    }

    listaTamanhos.addEventListener(
        "click",
        function (evento) {
            const botao =
                evento.target.closest(
                    ".botao-tamanho"
                );

            if (
                !botao ||
                botao.disabled ||
                !listaTamanhos.contains(
                    botao
                )
            ) {
                return;
            }

            const tamanho =
                botao.getAttribute(
                    "data-tamanho"
                ) || "";

            const idOpcaoVisual =
                card.getAttribute(
                    "data-opcao-visual-ativa"
                ) || "";

            const variacao =
                obterVariacaoSelecionada(
                    produto,
                    idOpcaoVisual,
                    tamanho
                );

            if (!variacao) {
                return;
            }

            marcarTamanhoAtivo(
                listaTamanhos,
                tamanho
            );

            atualizarEstadoVariacaoCard(
                card,
                elementoSku,
                botaoAdicionar,
                variacao
            );
        }
    );

    botaoMenos.addEventListener(
        "click",
        function () {
            atualizarQuantidadeCard(
                campoQuantidade,
                Number(
                    campoQuantidade.value
                ) - 1
            );
        }
    );

    botaoMais.addEventListener(
        "click",
        function () {
            atualizarQuantidadeCard(
                campoQuantidade,
                Number(
                    campoQuantidade.value
                ) + 1
            );
        }
    );

    campoQuantidade.addEventListener(
        "change",
        function () {
            atualizarQuantidadeCard(
                campoQuantidade,
                campoQuantidade.value
            );
        }
    );

    campoQuantidade.addEventListener(
        "blur",
        function () {
            atualizarQuantidadeCard(
                campoQuantidade,
                campoQuantidade.value
            );
        }
    );

    botaoAdicionar.addEventListener(
        "click",
        function () {
            const idOpcaoVisual =
                card.getAttribute(
                    "data-opcao-visual-ativa"
                ) || "";

            const tamanho =
                card.getAttribute(
                    "data-tamanho-ativo"
                ) || "";

            const variacao =
                obterVariacaoSelecionada(
                    produto,
                    idOpcaoVisual,
                    tamanho
                );

            if (!variacao) {
                mostrarNotificacao(
                    "Essa combinação está indisponível.",
                    true
                );
                return;
            }

            const opcao =
                obterOpcaoVisual(
                    produto,
                    idOpcaoVisual
                );

            if (!opcao) {
                mostrarNotificacao(
                    "Não foi possível identificar a variação visual.",
                    true
                );
                return;
            }

            adicionarAoCarrinho({
                id: produto.id,
                codigo: produto.codigo,
                sku: variacao.sku,
                nome: produto.nome,
                linha: produto.linha,
                categoria: produto.categoria,
                vendedora:
                    obterVendedoraOrigem(),
                opcaoVisual: opcao.id,
                cor: opcao.cor,
                tipo: opcao.tipo || "",
                tamanho:
                    variacao.tamanho,
                quantidade:
                    atualizarQuantidadeCard(
                        campoQuantidade,
                        campoQuantidade.value
                    ),
                imagem: opcao.imagem
            });
        }
    );

    return card;
}


function atualizarEstadoVariacaoCard(
    card,
    elementoSku,
    botaoAdicionar,
    variacao
) {
    if (variacao) {
        card.setAttribute(
            "data-tamanho-ativo",
            variacao.tamanho
        );

        elementoSku.textContent =
            "SKU " + variacao.sku;

        botaoAdicionar.disabled =
            false;

        botaoAdicionar.textContent =
            "Adicionar ao pedido";

        return;
    }

    card.setAttribute(
        "data-tamanho-ativo",
        ""
    );

    elementoSku.textContent =
        "SKU indisponível";

    botaoAdicionar.disabled =
        true;

    botaoAdicionar.textContent =
        "Indisponível";
}


function obterImagemProduto(
    produto,
    idOpcaoVisual
) {
    const opcao =
        obterOpcaoVisual(
            produto,
            idOpcaoVisual
        );

    if (opcao && opcao.imagem) {
        return textoSeguro(
            opcao.imagem
        );
    }

    if (
        produto &&
        Array.isArray(
            produto.opcoesVisuais
        ) &&
        produto.opcoesVisuais[0] &&
        produto.opcoesVisuais[0].imagem
    ) {
        return textoSeguro(
            produto.opcoesVisuais[0]
                .imagem
        );
    }

    return criarImagemSubstituta(
        produto
            ? produto.nome
            : "Flor de Pequi"
    );
}


/* ==========================================================================
   Carrinho
   ========================================================================== */

function adicionarAoCarrinho(novoItem) {
    const carrinho =
        obterCarrinho();

    const chaveNovoItem =
        criarChaveItem(novoItem);

    const itemExistente =
        carrinho.find(function (item) {
            return (
                criarChaveItem(item) ===
                chaveNovoItem
            );
        });

    if (itemExistente) {
        itemExistente.quantidade =
            limitarQuantidade(
                Number(
                    itemExistente.quantidade
                ) +
                Number(
                    novoItem.quantidade
                )
            );
    } else {
        carrinho.push(novoItem);
    }

    salvarCarrinho(carrinho);
    atualizarContadoresCarrinho();

    mostrarNotificacao(
        novoItem.nome +
        " foi adicionado ao pedido."
    );
}

function itemCarrinhoEhValido(item) {
    if (
        !item ||
        typeof item !== "object" ||
        Array.isArray(item)
    ) {
        return false;
    }

    const identificador =
        textoSeguro(
            item.sku ||
            item.codigo ||
            item.id
        ).trim();

    const nome =
        textoSeguro(
            item.nome
        ).trim();

    const cor =
        textoSeguro(
            item.cor
        ).trim();

    const tamanho =
        textoSeguro(
            item.tamanho
        ).trim();

    return Boolean(
        identificador &&
        nome &&
        cor &&
        tamanho
    );
}

function obterCarrinho() {
    const conteudoSalvo =
        lerArmazenamento(
            "local",
            CHAVE_CARRINHO
        );

    if (!conteudoSalvo) {
        return [];
    }

    try {
        const carrinho =
            JSON.parse(
                conteudoSalvo
            );

        if (!Array.isArray(carrinho)) {
            removerArmazenamento(
                "local",
                CHAVE_CARRINHO
            );

            return [];
        }

        const carrinhoValido = [];
        let precisaCorrigir = false;

        carrinho.forEach(function (item) {
            if (
                !itemCarrinhoEhValido(
                    item
                )
            ) {
                precisaCorrigir = true;
                return;
            }

            const quantidadeNormalizada =
                limitarQuantidade(
                    item.quantidade
                );

            if (
                item.quantidade !==
                quantidadeNormalizada
            ) {
                item = Object.assign(
                    {},
                    item,
                    {
                        quantidade:
                            quantidadeNormalizada
                    }
                );

                precisaCorrigir = true;
            }

            carrinhoValido.push(item);
        });

        /*
         * Mantém no armazenamento somente registros
         * estruturalmente utilizáveis pelo catálogo.
         */
        if (precisaCorrigir) {
            salvarCarrinho(
                carrinhoValido
            );
        }

        return carrinhoValido;
    } catch (erro) {
        if (
            window.console &&
            typeof console.error ===
            "function"
        ) {
            console.error(
                "Erro ao carregar o carrinho:",
                erro
            );
        }

        removerArmazenamento(
            "local",
            CHAVE_CARRINHO
        );

        return [];
    }
}


function salvarCarrinho(carrinho) {
    gravarArmazenamento(
        "local",
        CHAVE_CARRINHO,
        JSON.stringify(carrinho)
    );
}


function criarChaveItem(item) {
    const sku =
        textoSeguro(item.sku).trim();

    if (sku) {
        return "sku__" + sku;
    }

    /*
     * Compatibilidade com itens salvos
     * por versões anteriores ao SKU.
     */
    return [
        textoSeguro(item.id),
        textoSeguro(item.cor),
        textoSeguro(item.tipo),
        textoSeguro(item.tamanho)
    ].join("__");
}


function atualizarContadoresCarrinho() {
    const quantidadeTotal =
        obterCarrinho().reduce(
            function (total, item) {
                return (
                    total +
                    limitarQuantidade(
                        item.quantidade
                    )
                );
            },
            0
        );

    document
        .querySelectorAll(
            "[data-contador-carrinho]"
        )
        .forEach(function (contador) {
            contador.textContent =
                quantidadeTotal;
        });
}
/* ==========================================================================
   Página do carrinho
   ========================================================================== */

function iniciarPaginaCarrinho() {
    carregarDadosCliente();
    configurarDadosCliente();
    configurarBotoesCarrinho();
    renderizarCarrinho();
}


function configurarDadosCliente() {
    [
        "nome-cliente",
        "loja-cliente",
        "cidade-cliente"
    ].forEach(function (id) {
        const campo =
            document.getElementById(id);

        if (campo) {
            campo.addEventListener(
                "input",
                salvarDadosCliente
            );
        }
    });
}


function carregarDadosCliente() {
    const dadosSalvos =
        lerArmazenamento(
            "local",
            CHAVE_CLIENTE
        );

    if (!dadosSalvos) {
        return;
    }

    try {
        const dados =
            JSON.parse(dadosSalvos);

        if (
            !dados ||
            typeof dados !== "object" ||
            Array.isArray(dados)
        ) {
            removerArmazenamento(
                "local",
                CHAVE_CLIENTE
            );

            return;
        }

        definirValorCampo(
            "nome-cliente",
            dados.nome || ""
        );

        definirValorCampo(
            "loja-cliente",
            dados.loja || ""
        );

        definirValorCampo(
            "cidade-cliente",
            dados.cidade || ""
        );
    } catch (erro) {
        if (
            window.console &&
            typeof console.error ===
            "function"
        ) {
            console.error(
                "Erro ao carregar os dados da cliente:",
                erro
            );
        }

        removerArmazenamento(
            "local",
            CHAVE_CLIENTE
        );
    }
}


function definirValorCampo(id, valor) {
    const campo =
        document.getElementById(id);

    if (campo) {
        campo.value = valor;
    }
}


function obterDadosCliente() {
    const campoNome =
        document.getElementById(
            "nome-cliente"
        );

    const campoLoja =
        document.getElementById(
            "loja-cliente"
        );

    const campoCidade =
        document.getElementById(
            "cidade-cliente"
        );

    return {
        nome:
            campoNome
                ? campoNome.value.trim()
                : "",

        loja:
            campoLoja
                ? campoLoja.value.trim()
                : "",

        cidade:
            campoCidade
                ? campoCidade.value.trim()
                : ""
    };
}

function validarDadosClienteParaEnvio(
    cliente
) {
    const validacoes = [
        {
            propriedade: "nome",
            campo: "nome-cliente",
            mensagem:
                "Informe seu nome antes de enviar o pedido."
        },
        {
            propriedade: "cidade",
            campo: "cidade-cliente",
            mensagem:
                "Informe sua cidade e estado antes de enviar o pedido."
        }
    ];

    for (
        const validacao
        of validacoes
    ) {
        const valor =
            textoSeguro(
                cliente[
                validacao.propriedade
                ]
            ).trim();

        if (valor) {
            continue;
        }

        const campo =
            document.getElementById(
                validacao.campo
            );

        if (campo) {
            campo.focus();
        }

        mostrarNotificacao(
            validacao.mensagem,
            true
        );

        return false;
    }

    return true;
}


function salvarDadosCliente() {
    gravarArmazenamento(
        "local",
        CHAVE_CLIENTE,
        JSON.stringify(
            obterDadosCliente()
        )
    );
}


function configurarBotoesCarrinho() {
    const botaoFinalizar =
        document.getElementById(
            "finalizar-pedido"
        );

    const botaoLimpar =
        document.getElementById(
            "limpar-carrinho"
        );

    if (botaoFinalizar) {
        botaoFinalizar.addEventListener(
            "click",
            finalizarPedido
        );
    }

    if (botaoLimpar) {
        botaoLimpar.addEventListener(
            "click",
            limparCarrinho
        );
    }
}


function renderizarCarrinho() {
    const lista =
        document.getElementById(
            "itens-carrinho"
        );

    const carrinhoVazio =
        document.getElementById(
            "carrinho-vazio"
        );

    const botaoFinalizar =
        document.getElementById(
            "finalizar-pedido"
        );

    const botaoLimpar =
        document.getElementById(
            "limpar-carrinho"
        );

    if (!lista || !carrinhoVazio) {
        return;
    }

    const carrinho =
        obterCarrinho();

    lista.innerHTML = "";

    const estaVazio =
        carrinho.length === 0;

    carrinhoVazio.hidden =
        !estaVazio;

    if (botaoFinalizar) {
        botaoFinalizar.disabled =
            estaVazio;
    }

    if (botaoLimpar) {
        botaoLimpar.disabled =
            estaVazio;
    }

    if (estaVazio) {
        atualizarResumoCarrinho([]);
        atualizarContadoresCarrinho();
        return;
    }

    const fragmento =
        document.createDocumentFragment();

    carrinho.forEach(function (item) {
        fragmento.appendChild(
            criarElementoItemCarrinho(
                item
            )
        );
    });

    lista.appendChild(fragmento);

    atualizarResumoCarrinho(
        carrinho
    );

    atualizarContadoresCarrinho();
}


function criarElementoItemCarrinho(item) {
    const artigo =
        document.createElement(
            "article"
        );

    const quantidade =
        limitarQuantidade(
            item.quantidade
        );

    const atributosImagemCarrinho =
        criarAtributosImagemResponsiva(
            item.imagem || "",
            SIZES_IMAGEM_CARRINHO
        );

    artigo.className =
        "item-carrinho";

    const linhaSku =
        item.sku
            ? [
                '<p class="item-carrinho-codigo">',
                "SKU: ",
                escaparHtml(item.sku),
                "</p>"
            ].join("")
            : "";

    const linhaTipo =
        item.tipo
            ? [
                "<span>",
                "Tipo: <strong>",
                escaparHtml(item.tipo),
                "</strong>",
                "</span>"
            ].join("")
            : "";

    artigo.innerHTML = [
        '<div class="item-carrinho-imagem">',
        '<img',
        atributosImagemCarrinho,
        ' alt="',
        escaparHtml(item.nome),
        '"',
        ' loading="lazy"',
        ' decoding="async"',
        ' width="300"',
        ' height="400"',
        ">",
        "</div>",

        '<div class="item-carrinho-info">',
        "<h3>",
        escaparHtml(item.nome),
        "</h3>",

        '<p class="item-carrinho-codigo">',
        "Código: ",
        escaparHtml(
            item.codigo ||
            item.id
        ),
        "</p>",

        linhaSku,

        '<div class="item-carrinho-variacoes">',
        "<span>",
        "Cor: <strong>",
        escaparHtml(item.cor),
        "</strong>",
        "</span>",

        linhaTipo,

        "<span>",
        "Linha: <strong>",
        escaparHtml(
            item.linha ||
            "Conforte"
        ),
        "</strong>",
        "</span>",

        "<span>",
        "Tamanho: <strong>",
        escaparHtml(
            item.tamanho
        ),
        "</strong>",
        "</span>",
        "</div>",
        "</div>",

        '<div class="item-carrinho-acoes">',
        '<strong class="item-subtotal">',
        quantidade,
        " peça(s)",
        "</strong>",

        '<div class="controle-quantidade">',
        '<button type="button"',
        ' class="diminuir-quantidade"',
        ' aria-label="Diminuir quantidade">',
        "−",
        "</button>",

        '<input type="number"',
        ' class="quantidade-carrinho"',
        ' value="',
        quantidade,
        '"',
        ' min="1"',
        ' max="999"',
        ' inputmode="numeric"',
        ' pattern="[0-9]*"',
        ' aria-label="Quantidade">',

        '<button type="button"',
        ' class="aumentar-quantidade"',
        ' aria-label="Aumentar quantidade">',
        "+",
        "</button>",
        "</div>",

        '<button type="button"',
        ' class="remover-item">',
        "Remover",
        "</button>",
        "</div>"
    ].join("");

    const imagem =
        artigo.querySelector("img");

    const campoQuantidade =
        artigo.querySelector(
            ".quantidade-carrinho"
        );

    const botaoDiminuir =
        artigo.querySelector(
            ".diminuir-quantidade"
        );

    const botaoAumentar =
        artigo.querySelector(
            ".aumentar-quantidade"
        );

    const botaoRemover =
        artigo.querySelector(
            ".remover-item"
        );

    const chaveItem =
        criarChaveItem(item);

    configurarFallbackImagem(
        imagem,
        item.nome
    );

    botaoDiminuir.addEventListener(
        "click",
        function () {
            alterarQuantidadeItem(
                chaveItem,
                limitarQuantidade(
                    campoQuantidade.value
                ) - 1
            );
        }
    );

    botaoAumentar.addEventListener(
        "click",
        function () {
            alterarQuantidadeItem(
                chaveItem,
                limitarQuantidade(
                    campoQuantidade.value
                ) + 1
            );
        }
    );

    campoQuantidade.addEventListener(
        "change",
        function () {
            alterarQuantidadeItem(
                chaveItem,
                campoQuantidade.value
            );
        }
    );

    botaoRemover.addEventListener(
        "click",
        function () {
            removerItemCarrinho(
                chaveItem
            );
        }
    );

    return artigo;
}


function alterarQuantidadeItem(
    chaveItem,
    quantidade
) {
    const carrinho =
        obterCarrinho();

    const item =
        carrinho.find(
            function (itemCarrinho) {
                return (
                    criarChaveItem(
                        itemCarrinho
                    ) === chaveItem
                );
            }
        );

    if (!item) {
        return;
    }

    item.quantidade =
        limitarQuantidade(quantidade);

    salvarCarrinho(carrinho);
    renderizarCarrinho();
}


function removerItemCarrinho(chaveItem) {
    const carrinhoAtualizado =
        obterCarrinho().filter(
            function (item) {
                return (
                    criarChaveItem(item) !==
                    chaveItem
                );
            }
        );

    salvarCarrinho(
        carrinhoAtualizado
    );

    renderizarCarrinho();

    mostrarNotificacao(
        "Produto removido do pedido."
    );
}


function limparCarrinho() {
    if (
        obterCarrinho().length === 0
    ) {
        return;
    }

    const confirmou =
        window.confirm(
            "Deseja remover todos os produtos do pedido?"
        );

    if (!confirmou) {
        return;
    }

    removerArmazenamento(
        "local",
        CHAVE_CARRINHO
    );

    renderizarCarrinho();

    mostrarNotificacao(
        "Todos os produtos foram removidos."
    );
}

function atualizarAvisoMinimoRevenda(
    totalItens
) {
    const aviso =
        document.getElementById(
            "aviso-minimo-revenda"
        );

    if (!aviso) {
        return;
    }

    aviso.classList.remove(
        "aviso-minimo-revenda-vazio",
        "aviso-minimo-revenda-abaixo",
        "aviso-minimo-revenda-atingido"
    );

    if (totalItens === 0) {
        aviso.classList.add(
            "aviso-minimo-revenda-vazio"
        );

        aviso.textContent =
            "Pedido mínimo para revenda: " +
            PEDIDO_MINIMO_REVENDA +
            " peças. Adicione produtos para montar sua solicitação.";

        return;
    }

    if (
        totalItens <
        PEDIDO_MINIMO_REVENDA
    ) {
        const quantidadeFaltante =
            PEDIDO_MINIMO_REVENDA -
            totalItens;

        const textoFaltante =
            quantidadeFaltante === 1
                ? "Falta 1 peça"
                : "Faltam " +
                quantidadeFaltante +
                " peças";

        aviso.classList.add(
            "aviso-minimo-revenda-abaixo"
        );

        aviso.textContent =
            "Pedido mínimo para revenda: " +
            PEDIDO_MINIMO_REVENDA +
            " peças. " +
            textoFaltante +
            " para atingir o mínimo. " +
            "Solicitações menores, inclusive complementos de pedido, " +
            "podem ser enviadas normalmente para atendimento.";

        return;
    }

    aviso.classList.add(
        "aviso-minimo-revenda-atingido"
    );

    aviso.textContent =
        "Pedido dentro do mínimo para revenda. " +
        "O mínimo de " +
        PEDIDO_MINIMO_REVENDA +
        " peças foi atingido.";
}


function atualizarResumoCarrinho(carrinho) {
    const totalItens =
        carrinho.reduce(
            function (total, item) {
                return (
                    total +
                    limitarQuantidade(
                        item.quantidade
                    )
                );
            },
            0
        );

    const elementoTotalItens =
        document.getElementById(
            "total-itens"
        );

    if (elementoTotalItens) {
        elementoTotalItens.textContent =
            totalItens;
    }

    atualizarAvisoMinimoRevenda(
        totalItens
    );
}


/* ==========================================================================
   Finalização do pedido
   ========================================================================== */

function finalizarPedido() {
    const carrinho =
        obterCarrinho();

    if (carrinho.length === 0) {
        mostrarNotificacao(
            "Adicione produtos antes de finalizar.",
            true
        );

        return;
    }

    const cliente =
        obterDadosCliente();

    if (
        !validarDadosClienteParaEnvio(
            cliente
        )
    ) {
        return;
    }

    salvarDadosCliente();

    const mensagem =
        criarMensagemPedido(
            carrinho,
            cliente
        );

    let destino =
        URL_ATENDIMENTO +
        "?pedido=" +
        encodeURIComponent(mensagem) +
        "&origem=catalogo";

    const vendedoraOrigem =
        obterVendedoraPedido(
            carrinho
        );

    if (vendedoraOrigem) {
        destino +=
            "&vendedora=" +
            encodeURIComponent(
                vendedoraOrigem
            );
    }

    /*
     * A seleção é encerrada no momento em que a cliente
     * solicita o envio para o WhatsApp.
     */
    removerArmazenamento(
        "local",
        CHAVE_CARRINHO
    );

    atualizarContadoresCarrinho();

    const botaoFinalizar =
        document.getElementById(
            "finalizar-pedido"
        );

    if (botaoFinalizar) {
        botaoFinalizar.disabled = true;
        botaoFinalizar.textContent =
            "Abrindo o WhatsApp...";
    }

    window.location.href = destino;
}


function criarMensagemPedido(
    carrinho,
    cliente
) {
    let totalItens = 0;

    const linhas = [
        "Olá! Vim pelo catálogo da Flor de Pequi.",
        "",
        "*DADOS DA CLIENTE*",
        "Nome: " + cliente.nome
    ];

    if (cliente.loja) {
        linhas.push(
            "Loja: " + cliente.loja
        );
    }

    if (cliente.cidade) {
        linhas.push(
            "Cidade: " + cliente.cidade
        );
    }

    linhas.push(
        "",
        "*PRODUTOS SELECIONADOS*",
        ""
    );

    carrinho.forEach(function (
        item,
        indice
    ) {
        const quantidade =
            limitarQuantidade(
                item.quantidade
            );

        totalItens += quantidade;

        linhas.push(
            (indice + 1) +
            ". *" +
            item.nome +
            "*"
        );

        linhas.push(
            "Código: " +
            (item.codigo || item.id)
        );

        if (item.sku) {
            linhas.push(
                "SKU: " + item.sku
            );
        }

        linhas.push(
            "Linha: " +
            (item.linha || "Conforte")
        );

        linhas.push(
            "Cor: " + item.cor
        );

        if (item.tipo) {
            linhas.push(
                "Tipo: " + item.tipo
            );
        }

        linhas.push(
            "Tamanho: " +
            item.tamanho
        );

        linhas.push(
            "Quantidade: " +
            quantidade
        );

        linhas.push("");
    });

    linhas.push(
        "*Total de peças: " +
        totalItens +
        "*",
        ""
    );

    if (
        totalItens <
        PEDIDO_MINIMO_REVENDA
    ) {
        linhas.push(
            "⚠️ *Pedido abaixo do mínimo para revenda.*",
            "O pedido mínimo para revenda é de " +
            PEDIDO_MINIMO_REVENDA +
            " peças.",
            "Esta solicitação possui " +
            totalItens +
            (
                totalItens === 1
                    ? " peça."
                    : " peças."
            ),
            "",
            "A solicitação está sendo enviada normalmente para atendimento.",
            ""
        );
    } else {
        linhas.push(
            "✅ Pedido dentro do mínimo de " +
            PEDIDO_MINIMO_REVENDA +
            " peças para revenda.",
            ""
        );
    }

    linhas.push(
        "Gostaria de confirmar a disponibilidade e as condições comerciais deste pedido."
    );

    return linhas.join("\n");
}


function obterVendedoraPedido(carrinho) {
    const origemAtual =
        obterVendedoraOrigem();

    if (origemAtual) {
        return origemAtual;
    }

    for (
        let i = 0;
        i < carrinho.length;
        i += 1
    ) {
        const vendedora =
            normalizarIdentificadorVendedora(
                carrinho[i].vendedora
            );

        if (vendedora) {
            return vendedora;
        }
    }

    return "";
}

/* ==========================================================================
   Armazenamento protegido
   ========================================================================== */

function obterMemoria(tipo) {
    return tipo === "session"
        ? memoriaSessao
        : memoriaLocal;
}


function obterArmazenamento(tipo) {
    try {
        return tipo === "session"
            ? window.sessionStorage
            : window.localStorage;
    } catch (erro) {
        return null;
    }
}


function lerArmazenamento(
    tipo,
    chave
) {
    const memoria =
        obterMemoria(tipo);

    const armazenamento =
        obterArmazenamento(tipo);

    if (armazenamento) {
        try {
            const valor =
                armazenamento.getItem(
                    chave
                );

            if (valor !== null) {
                return valor;
            }
        } catch (erro) {
            /* Usa a memória temporária. */
        }
    }

    return Object.prototype
        .hasOwnProperty.call(
            memoria,
            chave
        )
        ? memoria[chave]
        : null;
}


function gravarArmazenamento(
    tipo,
    chave,
    valor
) {
    const memoria =
        obterMemoria(tipo);

    const armazenamento =
        obterArmazenamento(tipo);

    memoria[chave] = valor;

    if (!armazenamento) {
        return;
    }

    try {
        armazenamento.setItem(
            chave,
            valor
        );
    } catch (erro) {
        /*
         * O site continua operando com
         * a memória temporária da página.
         */
    }
}


function removerArmazenamento(
    tipo,
    chave
) {
    const memoria =
        obterMemoria(tipo);

    const armazenamento =
        obterArmazenamento(tipo);

    if (
        Object.prototype
            .hasOwnProperty.call(
                memoria,
                chave
            )
    ) {
        delete memoria[chave];
    }

    if (!armazenamento) {
        return;
    }

    try {
        armazenamento.removeItem(
            chave
        );
    } catch (erro) {
        /* Já removido da memória temporária. */
    }
}


/* ==========================================================================
   Utilidades
   ========================================================================== */

function limitarQuantidade(valor) {
    const quantidade =
        parseInt(valor, 10);

    if (
        Number.isNaN(quantidade) ||
        quantidade < 1
    ) {
        return 1;
    }

    return Math.min(
        quantidade,
        999
    );
}


function textoSeguro(valor) {
    return (
        valor === null ||
        typeof valor === "undefined"
    )
        ? ""
        : String(valor);
}


function normalizarTexto(texto) {
    let resultado =
        textoSeguro(texto)
            .toLowerCase();

    if (
        typeof resultado.normalize ===
        "function"
    ) {
        resultado =
            resultado
                .normalize("NFD")
                .replace(
                    /[\u0300-\u036f]/g,
                    ""
                );
    }

    return resultado.trim();
}


function normalizarClasse(valor) {
    return normalizarTexto(valor)
        .replace(
            /[^a-z0-9]+/g,
            "-"
        )
        .replace(
            /^-+|-+$/g,
            ""
        );
}


function escaparHtml(valor) {
    return textoSeguro(valor)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}


function mostrarNotificacao(
    mensagem,
    erro
) {
    const notificacao =
        document.getElementById(
            "notificacao"
        );

    if (!notificacao) {
        return;
    }

    window.clearTimeout(
        tempoNotificacao
    );

    notificacao.textContent =
        mensagem;

    notificacao.className =
        erro
            ? "notificacao erro visivel"
            : "notificacao visivel";

    tempoNotificacao =
        window.setTimeout(
            function () {
                notificacao.className =
                    "notificacao";
            },
            3000
        );
}


function criarImagemSubstituta(
    nomeProduto
) {
    const nomeSeguro =
        escaparTextoSvg(
            nomeProduto ||
            "Flor de Pequi"
        );

    const svg = [
        '<svg xmlns="http://www.w3.org/2000/svg"',
        ' width="600" height="800"',
        ' viewBox="0 0 600 800">',
        '<rect width="600" height="800" fill="#f2e6dc"/>',

        '<text x="300" y="365"',
        ' text-anchor="middle"',
        ' font-family="Arial, sans-serif"',
        ' font-size="34"',
        ' font-weight="700"',
        ' fill="#7d4b2f">',
        "Flor de Pequi",
        "</text>",

        '<text x="300" y="420"',
        ' text-anchor="middle"',
        ' font-family="Arial, sans-serif"',
        ' font-size="22"',
        ' fill="#706761">',
        nomeSeguro,
        "</text>",

        '<text x="300" y="470"',
        ' text-anchor="middle"',
        ' font-family="Arial, sans-serif"',
        ' font-size="18"',
        ' fill="#706761">',
        "Imagem indisponível",
        "</text>",

        "</svg>"
    ].join("");

    return (
        "data:image/svg+xml;charset=UTF-8," +
        encodeURIComponent(svg)
    );
}


function escaparTextoSvg(valor) {
    return textoSeguro(valor)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}