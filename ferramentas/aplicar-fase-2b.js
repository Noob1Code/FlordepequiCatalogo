#!/usr/bin/env node
"use strict";

/*
|--------------------------------------------------------------------------
| Flor de Pequi - Aplicador da Fase 2B
|--------------------------------------------------------------------------
|
| Este script altera SOMENTE:
|
|   catalogo/js/catalogo.js
|
| Objetivo:
|
| - consumir opcoesVisuais[] + variacoes[]
| - reutilizar uma imagem para vários SKUs/tamanhos
| - selecionar apenas tamanhos válidos para a opção visual
| - respeitar disponivel
| - mostrar e transportar SKU até o carrinho/WhatsApp
| - manter compatibilidade com itens antigos do localStorage
|
| Uso:
|
|   node ferramentas/aplicar-fase-2b.js
|
| O script cria automaticamente:
|
|   catalogo/js/catalogo.antes-fase-2b.backup.js
|
|--------------------------------------------------------------------------
*/

const fs = require("fs");
const path = require("path");

const ARQUIVO = path.resolve(
    __dirname,
    "../catalogo/js/catalogo.js"
);

const BACKUP = path.resolve(
    __dirname,
    "../catalogo/js/catalogo.antes-fase-2b.backup.js"
);

/*
|--------------------------------------------------------------------------
| Utilidades internas do aplicador
|--------------------------------------------------------------------------
*/

function falhar(mensagem) {
    console.error("\nERRO:", mensagem);
    process.exit(1);
}

function encontrarFimFuncao(codigo, inicioFuncao) {
    const inicioChave = codigo.indexOf(
        "{",
        inicioFuncao
    );

    if (inicioChave === -1) {
        return -1;
    }

    let profundidade = 0;
    let modo = "codigo";
    let escape = false;

    for (
        let i = inicioChave;
        i < codigo.length;
        i += 1
    ) {
        const atual = codigo[i];
        const proximo = codigo[i + 1] || "";

        /*
        |--------------------------------------------------------------------------
        | Comentário de linha
        |--------------------------------------------------------------------------
        */

        if (modo === "linha") {
            if (atual === "\n") {
                modo = "codigo";
            }

            continue;
        }

        /*
        |--------------------------------------------------------------------------
        | Comentário de bloco
        |--------------------------------------------------------------------------
        */

        if (modo === "bloco") {
            if (
                atual === "*" &&
                proximo === "/"
            ) {
                modo = "codigo";
                i += 1;
            }

            continue;
        }

        /*
        |--------------------------------------------------------------------------
        | String com aspas simples
        |--------------------------------------------------------------------------
        */

        if (modo === "simples") {
            if (escape) {
                escape = false;
                continue;
            }

            if (atual === "\\") {
                escape = true;
                continue;
            }

            if (atual === "'") {
                modo = "codigo";
            }

            continue;
        }

        /*
        |--------------------------------------------------------------------------
        | String com aspas duplas
        |--------------------------------------------------------------------------
        */

        if (modo === "dupla") {
            if (escape) {
                escape = false;
                continue;
            }

            if (atual === "\\") {
                escape = true;
                continue;
            }

            if (atual === '"') {
                modo = "codigo";
            }

            continue;
        }

        /*
        |--------------------------------------------------------------------------
        | Template string
        |--------------------------------------------------------------------------
        */

        if (modo === "template") {
            if (escape) {
                escape = false;
                continue;
            }

            if (atual === "\\") {
                escape = true;
                continue;
            }

            if (atual === "`") {
                modo = "codigo";
            }

            continue;
        }

        /*
        |--------------------------------------------------------------------------
        | Entrada em comentário/string
        |--------------------------------------------------------------------------
        */

        if (
            atual === "/" &&
            proximo === "/"
        ) {
            modo = "linha";
            i += 1;
            continue;
        }

        if (
            atual === "/" &&
            proximo === "*"
        ) {
            modo = "bloco";
            i += 1;
            continue;
        }

        if (atual === "'") {
            modo = "simples";
            continue;
        }

        if (atual === '"') {
            modo = "dupla";
            continue;
        }

        if (atual === "`") {
            modo = "template";
            continue;
        }

        /*
        |--------------------------------------------------------------------------
        | Contagem das chaves da função
        |--------------------------------------------------------------------------
        */

        if (atual === "{") {
            profundidade += 1;
        } else if (atual === "}") {
            profundidade -= 1;

            if (profundidade === 0) {
                return i + 1;
            }
        }
    }

    return -1;
}

function substituirFuncao(
    codigo,
    nome,
    novaFuncao
) {
    const marcador =
        "function " + nome + "(";

    const inicio =
        codigo.indexOf(marcador);

    if (inicio === -1) {
        falhar(
            'Não encontrei a função "' +
            nome +
            '" no catalogo.js.'
        );
    }

    const fim =
        encontrarFimFuncao(
            codigo,
            inicio
        );

    if (fim === -1) {
        falhar(
            'Não consegui determinar o fim da função "' +
            nome +
            '".'
        );
    }

    return (
        codigo.slice(0, inicio) +
        novaFuncao.trim() +
        codigo.slice(fim)
    );
}

function inserirDepoisDaFuncao(
    codigo,
    nome,
    trecho
) {
    const marcador =
        "function " + nome + "(";

    const inicio =
        codigo.indexOf(marcador);

    if (inicio === -1) {
        falhar(
            'Não encontrei a função "' +
            nome +
            '" para inserir auxiliares.'
        );
    }

    const fim =
        encontrarFimFuncao(
            codigo,
            inicio
        );

    if (fim === -1) {
        falhar(
            'Não consegui determinar o fim da função "' +
            nome +
            '".'
        );
    }

    return (
        codigo.slice(0, fim) +
        "\n\n" +
        trecho.trim() +
        "\n" +
        codigo.slice(fim)
    );
}

function substituirTrechoUnico(
    codigo,
    antigo,
    novo,
    descricao
) {
    const primeira =
        codigo.indexOf(antigo);

    if (primeira === -1) {
        falhar(
            "Não encontrei o trecho para alterar: " +
            descricao
        );
    }

    const segunda =
        codigo.indexOf(
            antigo,
            primeira + antigo.length
        );

    if (segunda !== -1) {
        falhar(
            "O trecho apareceu mais de uma vez. " +
            "Alteração cancelada por segurança: " +
            descricao
        );
    }

    return (
        codigo.slice(0, primeira) +
        novo +
        codigo.slice(
            primeira + antigo.length
        )
    );
}

/*
|--------------------------------------------------------------------------
| Nova normalização do produto
|--------------------------------------------------------------------------
*/

const NOVA_NORMALIZAR_PRODUTO = String.raw`
function normalizarProduto(produtoOriginal) {
    var produto = produtoOriginal || {};

    var opcoesOriginais = Array.isArray(produto.opcoesVisuais)
        ? produto.opcoesVisuais
        : [];

    var variacoesOriginais = Array.isArray(produto.variacoes)
        ? produto.variacoes
        : [];

    var opcoesVisuais = [];
    var idsVisuais = {};
    var variacoes = [];

    var i;

    /*
    |--------------------------------------------------------------------------
    | Opções visuais
    |--------------------------------------------------------------------------
    */

    for (
        i = 0;
        i < opcoesOriginais.length;
        i += 1
    ) {
        var opcaoOriginal =
            opcoesOriginais[i] || {};

        var idVisual =
            textoSeguro(
                opcaoOriginal.id
            ).trim();

        var cor =
            textoSeguro(
                opcaoOriginal.cor
            ).trim();

        var tipo =
            textoSeguro(
                opcaoOriginal.tipo
            ).trim();

        var imagem =
            textoSeguro(
                opcaoOriginal.imagem
            ).trim();

        if (
            !idVisual ||
            !cor ||
            !imagem ||
            idsVisuais[idVisual]
        ) {
            continue;
        }

        idsVisuais[idVisual] = true;

        opcoesVisuais.push({
            id: idVisual,
            cor: cor,
            tipo: tipo,
            imagem: imagem
        });
    }

    /*
    |--------------------------------------------------------------------------
    | Variações comerciais / SKUs
    |--------------------------------------------------------------------------
    */

    for (
        i = 0;
        i < variacoesOriginais.length;
        i += 1
    ) {
        var variacaoOriginal =
            variacoesOriginais[i] || {};

        var sku =
            textoSeguro(
                variacaoOriginal.sku
            ).trim();

        var opcaoVisual =
            textoSeguro(
                variacaoOriginal.opcaoVisual
            ).trim();

        var tamanho =
            textoSeguro(
                variacaoOriginal.tamanho
            ).trim();

        if (
            !sku ||
            !opcaoVisual ||
            !tamanho ||
            !idsVisuais[opcaoVisual]
        ) {
            continue;
        }

        variacoes.push({
            sku: sku,
            opcaoVisual: opcaoVisual,
            tamanho: tamanho,
            disponivel:
                variacaoOriginal.disponivel !== false
        });
    }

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

        destaque: Boolean(
            produto.destaque
        ),

        opcoesVisuais: opcoesVisuais,

        variacoes: variacoes
    };
}`;

/*
|--------------------------------------------------------------------------
| Funções auxiliares para opção visual + SKU
|--------------------------------------------------------------------------
*/

const AUXILIARES_VARIACOES = String.raw`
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

    for (
        var i = 0;
        i < produto.opcoesVisuais.length;
        i += 1
    ) {
        var opcao =
            produto.opcoesVisuais[i];

        if (
            opcao &&
            textoSeguro(opcao.id) ===
                textoSeguro(idOpcaoVisual)
        ) {
            return opcao;
        }
    }

    return null;
}

function criarRotuloOpcaoVisual(
    opcao
) {
    if (!opcao) {
        return "";
    }

    var cor =
        textoSeguro(
            opcao.cor
        ).trim();

    var tipo =
        textoSeguro(
            opcao.tipo
        ).trim();

    return tipo
        ? cor + " · " + tipo
        : cor;
}

function obterVariacoesDaOpcaoVisual(
    produto,
    idOpcaoVisual,
    somenteDisponiveis
) {
    var resultado = [];

    if (
        !produto ||
        !Array.isArray(
            produto.variacoes
        )
    ) {
        return resultado;
    }

    for (
        var i = 0;
        i < produto.variacoes.length;
        i += 1
    ) {
        var variacao =
            produto.variacoes[i];

        if (
            !variacao ||
            textoSeguro(
                variacao.opcaoVisual
            ) !==
                textoSeguro(
                    idOpcaoVisual
                )
        ) {
            continue;
        }

        if (
            somenteDisponiveis &&
            variacao.disponivel === false
        ) {
            continue;
        }

        resultado.push(
            variacao
        );
    }

    return resultado;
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

    for (
        var i = 0;
        i < produto.opcoesVisuais.length;
        i += 1
    ) {
        var opcao =
            produto.opcoesVisuais[i];

        var variacoes =
            obterVariacoesDaOpcaoVisual(
                produto,
                opcao.id,
                true
            );

        if (
            variacoes.length > 0
        ) {
            return opcao;
        }
    }

    return produto.opcoesVisuais.length
        ? produto.opcoesVisuais[0]
        : null;
}

function obterVariacaoSelecionada(
    produto,
    idOpcaoVisual,
    tamanho
) {
    if (
        !produto ||
        !Array.isArray(
            produto.variacoes
        )
    ) {
        return null;
    }

    for (
        var i = 0;
        i < produto.variacoes.length;
        i += 1
    ) {
        var variacao =
            produto.variacoes[i];

        if (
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
        ) {
            return variacao;
        }
    }

    return null;
}

function criarOpcoesSelectVisuais(
    produto,
    idSelecionado
) {
    var partes = [];

    for (
        var i = 0;
        i < produto.opcoesVisuais.length;
        i += 1
    ) {
        var opcao =
            produto.opcoesVisuais[i];

        var disponiveis =
            obterVariacoesDaOpcaoVisual(
                produto,
                opcao.id,
                true
            );

        var desabilitado =
            disponiveis.length === 0;

        partes.push(
            '<option value="' +
            escaparHtml(
                opcao.id
            ) +
            '"' +
            (
                opcao.id === idSelecionado
                    ? " selected"
                    : ""
            ) +
            (
                desabilitado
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
                desabilitado
                    ? " — indisponível"
                    : ""
            ) +
            "</option>"
        );
    }

    return partes.join("");
}

function atualizarSelectTamanhos(
    select,
    produto,
    idOpcaoVisual,
    tamanhoPreferido
) {
    while (
        select.firstChild
    ) {
        select.removeChild(
            select.firstChild
        );
    }

    var variacoes =
        obterVariacoesDaOpcaoVisual(
            produto,
            idOpcaoVisual,
            true
        );

    if (
        variacoes.length === 0
    ) {
        var opcaoVazia =
            document.createElement(
                "option"
            );

        opcaoVazia.value = "";

        opcaoVazia.textContent =
            "Indisponível";

        opcaoVazia.disabled = true;
        opcaoVazia.selected = true;

        select.appendChild(
            opcaoVazia
        );

        select.disabled = true;

        return null;
    }

    select.disabled = false;

    var variacaoSelecionada =
        null;

    for (
        var i = 0;
        i < variacoes.length;
        i += 1
    ) {
        var variacao =
            variacoes[i];

        var opcao =
            document.createElement(
                "option"
            );

        opcao.value =
            variacao.tamanho;

        opcao.textContent =
            variacao.tamanho;

        if (
            tamanhoPreferido &&
            variacao.tamanho ===
                tamanhoPreferido
        ) {
            opcao.selected = true;

            variacaoSelecionada =
                variacao;
        }

        select.appendChild(
            opcao
        );
    }

    if (
        !variacaoSelecionada
    ) {
        variacaoSelecionada =
            variacoes[0];
    }

    return variacaoSelecionada;
}

function atualizarSkuCard(
    elemento,
    produto,
    idOpcaoVisual,
    tamanho
) {
    if (!elemento) {
        return null;
    }

    var variacao =
        obterVariacaoSelecionada(
            produto,
            idOpcaoVisual,
            tamanho
        );

    elemento.textContent =
        variacao
            ? "SKU: " +
              variacao.sku
            : "SKU: indisponível";

    return variacao;
}`;

/*
|--------------------------------------------------------------------------
| Novo card de produto
|--------------------------------------------------------------------------
*/

const NOVO_CRIAR_CARD = String.raw`
function criarCardProduto(
    produto,
    posicao
) {
    var card =
        document.createElement(
            "article"
        );

    card.className =
        "card-produto";

    card.setAttribute(
        "data-posicao",
        String(posicao)
    );

    /*
    |--------------------------------------------------------------------------
    | Opção visual inicial
    |--------------------------------------------------------------------------
    */

    var opcaoInicial =
        obterPrimeiraOpcaoVisualDisponivel(
            produto
        );

    var idVisualInicial =
        opcaoInicial
            ? opcaoInicial.id
            : "";

    var variacoesIniciais =
        obterVariacoesDaOpcaoVisual(
            produto,
            idVisualInicial,
            true
        );

    var variacaoInicial =
        variacoesIniciais.length
            ? variacoesIniciais[0]
            : null;

    var tamanhoInicial =
        variacaoInicial
            ? variacaoInicial.tamanho
            : "";

    var imagemInicial =
        obterImagemProduto(
            produto,
            idVisualInicial
        );

    var opcoesVisuais =
        criarOpcoesSelectVisuais(
            produto,
            idVisualInicial
        );

    var selo =
        produto.destaque
            ? '<span class="selo-produto">Destaque</span>'
            : "";

    var descricao =
        produto.descricao
            ? '<p class="produto-descricao">' +
              escaparHtml(
                  produto.descricao
              ) +
              "</p>"
            : "";

    /*
    |--------------------------------------------------------------------------
    | HTML do card
    |--------------------------------------------------------------------------
    */

    card.innerHTML = [
        '<div class="produto-imagem">',

            '<img',
                ' src="',
                escaparHtml(
                    imagemInicial
                ),
                '"',

                ' alt="',
                escaparHtml(
                    produto.nome
                ),
                '"',

                ' loading="lazy"',
                ' decoding="async"',
                ' width="600"',
                ' height="800"',
            ">",

            selo,

        "</div>",

        '<div class="produto-conteudo">',

            '<span class="produto-linha produto-linha-' +
                normalizarClasse(
                    produto.linha
                ) +
            '">',

                "Linha ",
                escaparHtml(
                    produto.linha
                ),

            "</span>",

            '<span class="produto-categoria">',

                escaparHtml(
                    produto.categoria
                ),

            "</span>",

            '<h3 class="produto-titulo">',

                escaparHtml(
                    produto.nome
                ),

            "</h3>",

            '<p class="produto-codigo">',

                "Código: ",

                escaparHtml(
                    produto.codigo ||
                    produto.id
                ),

            "</p>",

            '<p class="produto-codigo produto-sku">',

                variacaoInicial
                    ? "SKU: " +
                      escaparHtml(
                          variacaoInicial.sku
                      )
                    : "SKU: indisponível",

            "</p>",

            descricao,

            '<div class="opcoes-produto">',

                '<div class="opcao-produto">',

                    "<label>",
                        "Cor / Variação",
                    "</label>",

                    '<select',
                        ' class="selecao-cor"',
                        ' aria-label="Escolher cor ou variação"',
                    ">",

                        opcoesVisuais,

                    "</select>",

                "</div>",

                '<div class="opcao-produto">',

                    "<label>",
                        "Tamanho",
                    "</label>",

                    '<select',
                        ' class="selecao-tamanho"',
                        ' aria-label="Escolher tamanho"',
                    ">",

                    "</select>",

                "</div>",

                '<div class="opcao-produto">',

                    "<label>",
                        "Quantidade",
                    "</label>",

                    '<input',
                        ' type="number"',
                        ' class="selecao-quantidade"',
                        ' value="1"',
                        ' min="1"',
                        ' max="999"',
                        ' inputmode="numeric"',
                        ' pattern="[0-9]*"',
                        ' aria-label="Quantidade"',
                    ">",

                "</div>",

            "</div>",

            '<button',
                ' type="button"',
                ' class="botao produto-adicionar"',
            ">",

                variacaoInicial
                    ? "Adicionar ao pedido"
                    : "Indisponível",

            "</button>",

        "</div>"
    ].join("");

    /*
    |--------------------------------------------------------------------------
    | Referências DOM
    |--------------------------------------------------------------------------
    */

    var imagem =
        card.querySelector(
            "img"
        );

    var selecaoVisual =
        card.querySelector(
            ".selecao-cor"
        );

    var selecaoTamanho =
        card.querySelector(
            ".selecao-tamanho"
        );

    var selecaoQuantidade =
        card.querySelector(
            ".selecao-quantidade"
        );

    var elementoSku =
        card.querySelector(
            ".produto-sku"
        );

    var botaoAdicionar =
        card.querySelector(
            ".produto-adicionar"
        );

    /*
    |--------------------------------------------------------------------------
    | Preenche tamanhos iniciais
    |--------------------------------------------------------------------------
    */

    atualizarSelectTamanhos(
        selecaoTamanho,
        produto,
        idVisualInicial,
        tamanhoInicial
    );

    botaoAdicionar.disabled =
        !variacaoInicial;

    /*
    |--------------------------------------------------------------------------
    | Fallback de imagem
    |--------------------------------------------------------------------------
    */

    imagem.addEventListener(
        "error",
        function () {
            imagem.src =
                criarImagemSubstituta(
                    produto.nome
                );
        }
    );

    /*
    |--------------------------------------------------------------------------
    | Troca da opção visual
    |--------------------------------------------------------------------------
    */

    selecaoVisual.addEventListener(
        "change",
        function () {
            var opcao =
                obterOpcaoVisual(
                    produto,
                    selecaoVisual.value
                );

            imagem.src =
                obterImagemProduto(
                    produto,
                    selecaoVisual.value
                );

            imagem.alt =
                opcao
                    ? produto.nome +
                      " - " +
                      criarRotuloOpcaoVisual(
                          opcao
                      )
                    : produto.nome;

            var variacao =
                atualizarSelectTamanhos(
                    selecaoTamanho,
                    produto,
                    selecaoVisual.value,
                    ""
                );

            atualizarSkuCard(
                elementoSku,
                produto,
                selecaoVisual.value,
                variacao
                    ? variacao.tamanho
                    : ""
            );

            botaoAdicionar.disabled =
                !variacao;

            botaoAdicionar.textContent =
                variacao
                    ? "Adicionar ao pedido"
                    : "Indisponível";
        }
    );

    /*
    |--------------------------------------------------------------------------
    | Troca de tamanho
    |--------------------------------------------------------------------------
    */

    selecaoTamanho.addEventListener(
        "change",
        function () {
            var variacao =
                atualizarSkuCard(
                    elementoSku,
                    produto,
                    selecaoVisual.value,
                    selecaoTamanho.value
                );

            botaoAdicionar.disabled =
                !variacao;

            botaoAdicionar.textContent =
                variacao
                    ? "Adicionar ao pedido"
                    : "Indisponível";
        }
    );

    /*
    |--------------------------------------------------------------------------
    | Adicionar ao pedido
    |--------------------------------------------------------------------------
    */

    botaoAdicionar.addEventListener(
        "click",
        function () {
            var variacao =
                obterVariacaoSelecionada(
                    produto,
                    selecaoVisual.value,
                    selecaoTamanho.value
                );

            if (!variacao) {
                mostrarNotificacao(
                    "Essa combinação está indisponível.",
                    true
                );

                return;
            }

            var opcao =
                obterOpcaoVisual(
                    produto,
                    variacao.opcaoVisual
                );

            if (!opcao) {
                mostrarNotificacao(
                    "Não foi possível identificar a variação visual.",
                    true
                );

                return;
            }

            var quantidade =
                limitarQuantidade(
                    selecaoQuantidade.value
                );

            selecaoQuantidade.value =
                quantidade;

            adicionarAoCarrinho({
                id: produto.id,

                codigo:
                    produto.codigo,

                sku:
                    variacao.sku,

                nome:
                    produto.nome,

                linha:
                    produto.linha,

                categoria:
                    produto.categoria,

                vendedora:
                    obterVendedoraOrigem(),

                opcaoVisual:
                    opcao.id,

                cor:
                    opcao.cor,

                tipo:
                    opcao.tipo || "",

                tamanho:
                    variacao.tamanho,

                quantidade:
                    quantidade,

                imagem:
                    opcao.imagem
            });
        }
    );

    return card;
}`;

/*
|--------------------------------------------------------------------------
| Resolver imagem pelo visual
|--------------------------------------------------------------------------
*/

const NOVO_OBTER_IMAGEM = String.raw`
function obterImagemProduto(
    produto,
    idOpcaoVisual
) {
    var opcao =
        obterOpcaoVisual(
            produto,
            idOpcaoVisual
        );

    if (
        opcao &&
        opcao.imagem
    ) {
        return textoSeguro(
            opcao.imagem
        );
    }

    if (
        produto &&
        Array.isArray(
            produto.opcoesVisuais
        ) &&
        produto.opcoesVisuais.length &&
        produto.opcoesVisuais[0].imagem
    ) {
        return textoSeguro(
            produto.opcoesVisuais[0].imagem
        );
    }

    return criarImagemSubstituta(
        produto
            ? produto.nome
            : "Flor de Pequi"
    );
}`;

/*
|--------------------------------------------------------------------------
| Carrinho passa a usar SKU como identidade
|--------------------------------------------------------------------------
*/

const NOVA_CHAVE_ITEM = String.raw`
function criarChaveItem(item) {
    var sku =
        textoSeguro(
            item.sku
        ).trim();

    if (sku) {
        return "sku__" + sku;
    }

    /*
     * Compatibilidade com itens salvos
     * por versões anteriores.
     */

    return [
        textoSeguro(item.id),
        textoSeguro(item.cor),
        textoSeguro(item.tipo),
        textoSeguro(item.tamanho)
    ].join("__");
}`;

/*
|--------------------------------------------------------------------------
| Item do carrinho
|--------------------------------------------------------------------------
*/

const NOVO_ITEM_CARRINHO = String.raw`
function criarElementoItemCarrinho(
    item
) {
    var artigo =
        document.createElement(
            "article"
        );

    var quantidade =
        limitarQuantidade(
            item.quantidade
        );

    artigo.className =
        "item-carrinho";

    var linhaSku =
        item.sku
            ? [
                '<p class="item-carrinho-codigo">',

                    "SKU: ",

                    escaparHtml(
                        item.sku
                    ),

                "</p>"
            ].join("")
            : "";

    var linhaTipo =
        item.tipo
            ? [
                "<span>",
                    "Tipo: <strong>",

                    escaparHtml(
                        item.tipo
                    ),

                    "</strong>",
                "</span>"
            ].join("")
            : "";

    artigo.innerHTML = [
        '<div class="item-carrinho-imagem">',

            '<img',
                ' src="',
                escaparHtml(
                    item.imagem || ""
                ),
                '"',

                ' alt="',
                escaparHtml(
                    item.nome
                ),
                '"',

                ' loading="lazy"',
                ' decoding="async"',
                ' width="300"',
                ' height="400"',
            ">",

        "</div>",

        '<div class="item-carrinho-info">',

            "<h3>",

                escaparHtml(
                    item.nome
                ),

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

                    escaparHtml(
                        item.cor
                    ),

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

                '<button',
                    ' type="button"',
                    ' class="diminuir-quantidade"',
                    ' aria-label="Diminuir quantidade"',
                ">",

                    "−",

                "</button>",

                '<input',
                    ' type="number"',
                    ' class="quantidade-carrinho"',
                    ' value="',
                    quantidade,
                    '"',
                    ' min="1"',
                    ' max="999"',
                    ' inputmode="numeric"',
                    ' pattern="[0-9]*"',
                    ' aria-label="Quantidade"',
                ">",

                '<button',
                    ' type="button"',
                    ' class="aumentar-quantidade"',
                    ' aria-label="Aumentar quantidade"',
                ">",

                    "+",

                "</button>",

            "</div>",

            '<button',
                ' type="button"',
                ' class="remover-item"',
            ">",

                "Remover",

            "</button>",

        "</div>"
    ].join("");

    var imagem =
        artigo.querySelector(
            "img"
        );

    var campoQuantidade =
        artigo.querySelector(
            ".quantidade-carrinho"
        );

    var botaoDiminuir =
        artigo.querySelector(
            ".diminuir-quantidade"
        );

    var botaoAumentar =
        artigo.querySelector(
            ".aumentar-quantidade"
        );

    var botaoRemover =
        artigo.querySelector(
            ".remover-item"
        );

    var chaveItem =
        criarChaveItem(
            item
        );

    imagem.addEventListener(
        "error",
        function () {
            imagem.src =
                criarImagemSubstituta(
                    item.nome
                );
        }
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
}`;

/*
|--------------------------------------------------------------------------
| Trecho antigo da mensagem do WhatsApp
|--------------------------------------------------------------------------
*/

const TRECHO_WHATSAPP_ANTIGO =
`        linhas.push("Código: " + (item.codigo || item.id));
        linhas.push("Linha: " + (item.linha || "Conforte"));
        linhas.push("Cor: " + item.cor);
        linhas.push("Tamanho: " + item.tamanho);
        linhas.push("Quantidade: " + quantidade);`;

/*
|--------------------------------------------------------------------------
| Novo trecho da mensagem
|--------------------------------------------------------------------------
*/

const TRECHO_WHATSAPP_NOVO =
`        linhas.push("Código: " + (item.codigo || item.id));

        if (item.sku) {
            linhas.push("SKU: " + item.sku);
        }

        linhas.push("Linha: " + (item.linha || "Conforte"));
        linhas.push("Cor: " + item.cor);

        if (item.tipo) {
            linhas.push("Tipo: " + item.tipo);
        }

        linhas.push("Tamanho: " + item.tamanho);
        linhas.push("Quantidade: " + quantidade);`;

/*
|--------------------------------------------------------------------------
| Execução
|--------------------------------------------------------------------------
*/

if (
    !fs.existsSync(
        ARQUIVO
    )
) {
    falhar(
        "Arquivo não encontrado:\n" +
        ARQUIVO +
        "\n\n" +
        "Verifique se existe:\n" +
        "catalogo/js/catalogo.js"
    );
}

let codigo =
    fs.readFileSync(
        ARQUIVO,
        "utf8"
    );

/*
|--------------------------------------------------------------------------
| Impede execução duplicada
|--------------------------------------------------------------------------
*/

if (
    codigo.indexOf(
        "function obterOpcaoVisual("
    ) !== -1 ||
    codigo.indexOf(
        "SKU: indisponível"
    ) !== -1
) {
    falhar(
        "O catalogo.js parece já ter recebido a Fase 2B.\n" +
        "Nenhuma alteração foi realizada."
    );
}

/*
|--------------------------------------------------------------------------
| Backup
|--------------------------------------------------------------------------
*/

fs.copyFileSync(
    ARQUIVO,
    BACKUP
);

/*
|--------------------------------------------------------------------------
| Normalização
|--------------------------------------------------------------------------
*/

codigo =
    substituirFuncao(
        codigo,
        "normalizarProduto",
        NOVA_NORMALIZAR_PRODUTO
    );

/*
|--------------------------------------------------------------------------
| Funções auxiliares
|--------------------------------------------------------------------------
*/

codigo =
    inserirDepoisDaFuncao(
        codigo,
        "normalizarProduto",
        AUXILIARES_VARIACOES
    );

/*
|--------------------------------------------------------------------------
| Card
|--------------------------------------------------------------------------
*/

codigo =
    substituirFuncao(
        codigo,
        "criarCardProduto",
        NOVO_CRIAR_CARD
    );

/*
|--------------------------------------------------------------------------
| Imagem
|--------------------------------------------------------------------------
*/

codigo =
    substituirFuncao(
        codigo,
        "obterImagemProduto",
        NOVO_OBTER_IMAGEM
    );

/*
|--------------------------------------------------------------------------
| Chave do carrinho
|--------------------------------------------------------------------------
*/

codigo =
    substituirFuncao(
        codigo,
        "criarChaveItem",
        NOVA_CHAVE_ITEM
    );

/*
|--------------------------------------------------------------------------
| Item do carrinho
|--------------------------------------------------------------------------
*/

codigo =
    substituirFuncao(
        codigo,
        "criarElementoItemCarrinho",
        NOVO_ITEM_CARRINHO
    );

/*
|--------------------------------------------------------------------------
| WhatsApp
|--------------------------------------------------------------------------
*/

codigo =
    substituirTrechoUnico(
        codigo,
        TRECHO_WHATSAPP_ANTIGO,
        TRECHO_WHATSAPP_NOVO,
        "SKU/tipo na mensagem do WhatsApp"
    );

/*
|--------------------------------------------------------------------------
| Salva
|--------------------------------------------------------------------------
*/

fs.writeFileSync(
    ARQUIVO,
    codigo,
    "utf8"
);

/*
|--------------------------------------------------------------------------
| Resultado
|--------------------------------------------------------------------------
*/

console.log(
    "\nFase 2B aplicada com sucesso."
);

console.log(
    "\nArquivo alterado:"
);

console.log(
    "  " + ARQUIVO
);

console.log(
    "\nBackup criado:"
);

console.log(
    "  " + BACKUP
);

console.log(
    "\nPróximo passo:"
);

console.log(
    "  node ferramentas/testar-fase-2b.js"
);