"use strict";

/*
|--------------------------------------------------------------------------
| Configurações
|--------------------------------------------------------------------------
*/

var CHAVE_CARRINHO = "florDePequiCarrinho";
var CHAVE_CLIENTE = "florDePequiCliente";
var CHAVE_PEDIDO_PENDENTE = "florDePequiPedidoPendente";
var CHAVE_VENDEDORA_ORIGEM = "florDePequiVendedoraOrigem";

var VENDEDORAS_VALIDAS = {
    kesia: "kesia",
    ludymilla: "ludymilla",
    ludy: "ludymilla",
    ana: "ana"
};

var ARQUIVO_PRODUTOS = "dados/produtos.json";
var URL_ATENDIMENTO = "https://flordepequi.com.br/atendimento";

var QUANTIDADE_POR_LOTE = 12;
var TEMPO_ESPERA_BUSCA = 180;

var produtosDoCatalogo = [];
var produtosFiltrados = [];
var quantidadeRenderizada = 0;

var tempoNotificacao = null;
var tempoBusca = null;

var memoriaLocal = {};
var memoriaSessao = {};

/*
|--------------------------------------------------------------------------
| Inicialização
|--------------------------------------------------------------------------
*/

document.addEventListener("DOMContentLoaded", iniciarAplicacao);

window.addEventListener("pageshow", function () {
    verificarRetornoDoWhatsapp();
});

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
    verificarRetornoDoWhatsapp();
    atualizarContadoresCarrinho();

    var paginaAtual = obterPaginaAtual();

    if (paginaAtual === "catalogo") {
        iniciarCatalogo();
    }

    if (paginaAtual === "carrinho") {
        iniciarPaginaCarrinho();
    }
}

function obterPaginaAtual() {
    return document.body.getAttribute("data-page") || "";
}

/*
|--------------------------------------------------------------------------
| Vendedora de origem
|--------------------------------------------------------------------------
*/

function configurarVendedoraOrigem() {
    var parametroInformado = obterParametroUrl("vendedora");
    var vendedoraDaUrl = normalizarIdentificadorVendedora(
        parametroInformado
    );

    if (vendedoraDaUrl) {
        salvarVendedoraOrigem(vendedoraDaUrl);
    } else if (obterPaginaAtual() === "catalogo") {
        /*
         * Abrir o link geral do catálogo, sem ?vendedora=...,
         * deve voltar a usar a roleta e remover uma origem antiga.
         */
        limparVendedoraOrigem();
    }

    var vendedoraOrigem = obterVendedoraOrigem();

    if (vendedoraOrigem) {
        atualizarLinksInternosComVendedora(vendedoraOrigem);
        atualizarLinksAtendimentoComVendedora(vendedoraOrigem);
    }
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
    removerArmazenamento("session", CHAVE_VENDEDORA_ORIGEM);
    removerArmazenamento("local", CHAVE_VENDEDORA_ORIGEM);
}

function obterVendedoraOrigem() {
    var vendedoraDaUrl = normalizarIdentificadorVendedora(
        obterParametroUrl("vendedora")
    );

    if (vendedoraDaUrl) {
        return vendedoraDaUrl;
    }

    var vendedoraDaSessao = normalizarIdentificadorVendedora(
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
    var consulta = textoSeguro(window.location.search);

    if (!consulta || consulta === "?") {
        return "";
    }

    var partes = consulta.replace(/^\?/, "").split("&");

    for (var i = 0; i < partes.length; i += 1) {
        var item = partes[i].split("=");
        var chave = item.shift();

        try {
            chave = decodeURIComponent(chave || "");
        } catch (erroChave) {
            chave = chave || "";
        }

        if (chave !== nome) {
            continue;
        }

        var valor = item.join("=").replace(/\+/g, " ");

        try {
            return decodeURIComponent(valor);
        } catch (erroValor) {
            return valor;
        }
    }

    return "";
}

function normalizarIdentificadorVendedora(valor) {
    var identificador = normalizarTexto(valor)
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
    var links = document.querySelectorAll(
        "a[href], [data-link-interno]"
    );

    for (var i = 0; i < links.length; i += 1) {
        var link = links[i];
        var hrefOriginal = link.getAttribute("href") || "";

        if (
            !hrefOriginal ||
            hrefOriginal.charAt(0) === "#" ||
            /^(https?:|mailto:|tel:|javascript:)/i.test(hrefOriginal)
        ) {
            continue;
        }

        var ehLinkDoCatalogo =
            hrefOriginal.indexOf("index.html") !== -1 ||
            hrefOriginal.indexOf("carrinho.html") !== -1 ||
            hrefOriginal === "./" ||
            hrefOriginal === ".";

        if (!ehLinkDoCatalogo) {
            continue;
        }

        link.setAttribute(
            "href",
            adicionarParametroUrl(
                hrefOriginal,
                "vendedora",
                vendedora
            )
        );
    }
}

function atualizarLinksAtendimentoComVendedora(vendedora) {
    var links = document.querySelectorAll(
        'a[href^="' + URL_ATENDIMENTO + '"]'
    );

    for (var i = 0; i < links.length; i += 1) {
        var hrefOriginal = links[i].getAttribute("href") || "";

        links[i].setAttribute(
            "href",
            adicionarParametroUrl(
                hrefOriginal,
                "vendedora",
                vendedora
            )
        );
    }
}

function adicionarParametroUrl(endereco, nome, valor) {
    var partesHash = endereco.split("#");
    var semHash = partesHash.shift();
    var hash = partesHash.length ? "#" + partesHash.join("#") : "";
    var partesConsulta = semHash.split("?");
    var caminho = partesConsulta.shift();
    var consulta = partesConsulta.join("?");
    var parametros = consulta ? consulta.split("&") : [];
    var novosParametros = [];

    for (var i = 0; i < parametros.length; i += 1) {
        if (!parametros[i]) {
            continue;
        }

        var chave = parametros[i].split("=")[0];

        try {
            chave = decodeURIComponent(chave || "");
        } catch (erro) {
            chave = chave || "";
        }

        if (chave !== nome) {
            novosParametros.push(parametros[i]);
        }
    }

    novosParametros.push(
        encodeURIComponent(nome) + "=" + encodeURIComponent(valor)
    );

    return caminho + "?" + novosParametros.join("&") + hash;
}

/*
|--------------------------------------------------------------------------
| Catálogo
|--------------------------------------------------------------------------
*/

function iniciarCatalogo() {
    configurarFiltros();
    configurarBotaoCarregarMais();

    carregarArquivoJson(
        ARQUIVO_PRODUTOS,
        function (dados) {
            if (!Array.isArray(dados)) {
                mostrarErroCatalogo(
                    "O arquivo produtos.json precisa conter uma lista de produtos."
                );
                return;
            }

            produtosDoCatalogo = [];

            for (var i = 0; i < dados.length; i += 1) {
                var produto = normalizarProduto(dados[i]);

                if (produto.id && produto.nome) {
                    produtosDoCatalogo.push(produto);
                }
            }

            preencherLinhas(produtosDoCatalogo);
            preencherCategorias(produtosDoCatalogo);
            aplicarFiltros();
        },
        function (erro) {
            if (window.console && console.error) {
                console.error(erro);
            }

            mostrarErroCatalogo(
                "Não foi possível carregar o catálogo. " +
                "Abra o projeto usando um servidor local, como o Live Server " +
                "ou o comando python -m http.server 5500."
            );
        }
    );
}

function carregarArquivoJson(caminho, sucesso, falha) {
    if (typeof window.fetch === "function") {
        window.fetch(caminho, { cache: "no-cache" })
            .then(function (resposta) {
                if (!resposta.ok) {
                    throw new Error(
                        "Não foi possível carregar os produtos. Código: " +
                        resposta.status
                    );
                }

                return resposta.json();
            })
            .then(sucesso)
            .catch(falha);

        return;
    }

    var requisicao = new XMLHttpRequest();

    requisicao.open("GET", caminho, true);

    requisicao.onreadystatechange = function () {
        if (requisicao.readyState !== 4) {
            return;
        }

        if (requisicao.status >= 200 && requisicao.status < 300) {
            try {
                sucesso(JSON.parse(requisicao.responseText));
            } catch (erroJson) {
                falha(erroJson);
            }

            return;
        }

        falha(
            new Error(
                "Não foi possível carregar os produtos. Código: " +
                requisicao.status
            )
        );
    };

    requisicao.onerror = function () {
        falha(new Error("Erro de rede ao carregar os produtos."));
    };

    requisicao.send();
}

function mostrarErroCatalogo(mensagem) {
    var statusCatalogo = document.getElementById("status-catalogo");

    if (!statusCatalogo) {
        return;
    }

    statusCatalogo.className = "status-catalogo erro";
    statusCatalogo.textContent = mensagem;

    atualizarAreaCarregarMais(false);
}

function normalizarProduto(produtoOriginal) {
    var produto = produtoOriginal || {};
    var variacoes = Array.isArray(produto.variacoes)
        ? produto.variacoes
        : [];

    var cores = Array.isArray(produto.cores)
        ? produto.cores.slice(0)
        : [];

    var tamanhos = Array.isArray(produto.tamanhos)
        ? produto.tamanhos.slice(0)
        : [];

    var coresDasVariacoes = [];
    var i;

    if (cores.length === 0) {
        for (i = 0; i < variacoes.length; i += 1) {
            if (variacoes[i] && variacoes[i].cor) {
                coresDasVariacoes.push(String(variacoes[i].cor));
            }
        }

        cores = coresDasVariacoes;
    }

    cores = removerValoresVaziosEDuplicados(cores);
    tamanhos = removerValoresVaziosEDuplicados(tamanhos);

    if (cores.length === 0) {
        cores = ["Única"];
    }

    if (tamanhos.length === 0) {
        tamanhos = ["Único"];
    }

    return {
        id: textoSeguro(produto.id).trim(),
        codigo: textoSeguro(produto.codigo).trim(),
        nome: textoSeguro(produto.nome).trim(),
        categoria: textoSeguro(produto.categoria || "Outros").trim(),
        linha: textoSeguro(produto.linha || "Conforte").trim(),
        descricao: textoSeguro(produto.descricao).trim(),
        imagem: textoSeguro(produto.imagem).trim(),
        destaque: Boolean(produto.destaque),
        cores: cores,
        tamanhos: tamanhos,
        variacoes: variacoes
    };
}

function removerValoresVaziosEDuplicados(lista) {
    var resultado = [];
    var valoresVistos = {};

    for (var i = 0; i < lista.length; i += 1) {
        var valor = textoSeguro(lista[i]).trim();

        if (!valor) {
            continue;
        }

        var chave = normalizarTexto(valor);

        if (!valoresVistos[chave]) {
            valoresVistos[chave] = true;
            resultado.push(valor);
        }
    }

    return resultado;
}

function configurarFiltros() {
    var campoBusca = document.getElementById("busca");
    var campoLinha = document.getElementById("linha");
    var campoCategoria = document.getElementById("categoria");

    if (campoBusca) {
        campoBusca.addEventListener("input", function () {
            window.clearTimeout(tempoBusca);

            tempoBusca = window.setTimeout(
                aplicarFiltros,
                TEMPO_ESPERA_BUSCA
            );
        });
    }

    if (campoLinha) {
        campoLinha.addEventListener("change", aplicarFiltros);
    }

    if (campoCategoria) {
        campoCategoria.addEventListener("change", aplicarFiltros);
    }
}

function configurarBotaoCarregarMais() {
    var botao = document.getElementById("carregar-mais");

    if (!botao) {
        return;
    }

    botao.addEventListener("click", function () {
        renderizarProximoLote();
    });
}

function preencherLinhas(produtos) {
    var campoLinha = document.getElementById("linha");

    if (!campoLinha) {
        return;
    }

    while (campoLinha.options.length > 1) {
        campoLinha.remove(1);
    }

    var linhas = [];
    var linhasVistas = {};

    for (var i = 0; i < produtos.length; i += 1) {
        var linha = produtos[i].linha || "Conforte";
        var chave = normalizarTexto(linha);

        if (!linhasVistas[chave]) {
            linhasVistas[chave] = true;
            linhas.push(linha);
        }
    }

    linhas.sort(function (a, b) {
        return a.localeCompare(b, "pt-BR");
    });

    for (var j = 0; j < linhas.length; j += 1) {
        var opcao = document.createElement("option");

        opcao.value = linhas[j];
        opcao.textContent = linhas[j];

        campoLinha.appendChild(opcao);
    }
}

function preencherCategorias(produtos) {
    var campoCategoria = document.getElementById("categoria");

    if (!campoCategoria) {
        return;
    }

    while (campoCategoria.options.length > 1) {
        campoCategoria.remove(1);
    }

    var categorias = [];
    var categoriasVistas = {};

    for (var i = 0; i < produtos.length; i += 1) {
        var categoria = produtos[i].categoria;
        var chave = normalizarTexto(categoria);

        if (!categoriasVistas[chave]) {
            categoriasVistas[chave] = true;
            categorias.push(categoria);
        }
    }

    categorias.sort(function (a, b) {
        return a.localeCompare(b, "pt-BR");
    });

    for (var j = 0; j < categorias.length; j += 1) {
        var opcao = document.createElement("option");

        opcao.value = categorias[j];
        opcao.textContent = categorias[j];

        campoCategoria.appendChild(opcao);
    }
}

function aplicarFiltros() {
    var campoBusca = document.getElementById("busca");
    var campoLinha = document.getElementById("linha");
    var campoCategoria = document.getElementById("categoria");

    var busca = campoBusca ? campoBusca.value : "";
    var linha = campoLinha ? campoLinha.value : "";
    var categoria = campoCategoria ? campoCategoria.value : "";

    var textoBuscado = normalizarTexto(busca);

    produtosFiltrados = [];

    for (var i = 0; i < produtosDoCatalogo.length; i += 1) {
        var produto = produtosDoCatalogo[i];

        var textoProduto = normalizarTexto(
            produto.nome + " " +
            produto.codigo + " " +
            produto.linha + " " +
            produto.categoria + " " +
            produto.descricao
        );

        var correspondeBusca =
            !textoBuscado || textoProduto.indexOf(textoBuscado) !== -1;

        var correspondeLinha =
            !linha || produto.linha === linha;

        var correspondeCategoria =
            !categoria || produto.categoria === categoria;

        if (
            correspondeBusca &&
            correspondeLinha &&
            correspondeCategoria
        ) {
            produtosFiltrados.push(produto);
        }
    }

    quantidadeRenderizada = 0;

    var listaProdutos = document.getElementById("lista-produtos");

    if (listaProdutos) {
        listaProdutos.innerHTML = "";
    }

    if (produtosFiltrados.length === 0) {
        atualizarStatusCatalogo();
        atualizarAreaCarregarMais(false);
        return;
    }

    renderizarProximoLote();
}

function renderizarProximoLote() {
    var listaProdutos = document.getElementById("lista-produtos");

    if (!listaProdutos) {
        return;
    }

    var botaoExiste = Boolean(document.getElementById("carregar-mais"));
    var tamanhoDoLote = botaoExiste
        ? QUANTIDADE_POR_LOTE
        : produtosFiltrados.length;

    var inicio = quantidadeRenderizada;
    var fim = Math.min(
        inicio + tamanhoDoLote,
        produtosFiltrados.length
    );

    var fragmento = document.createDocumentFragment();

    for (var i = inicio; i < fim; i += 1) {
        fragmento.appendChild(
            criarCardProduto(produtosFiltrados[i], i + 1)
        );
    }

    listaProdutos.appendChild(fragmento);

    quantidadeRenderizada = fim;

    atualizarStatusCatalogo();
    atualizarAreaCarregarMais(
        quantidadeRenderizada < produtosFiltrados.length
    );
}

function atualizarStatusCatalogo() {
    var statusCatalogo = document.getElementById("status-catalogo");

    if (!statusCatalogo) {
        return;
    }

    statusCatalogo.className = "status-catalogo";

    if (produtosFiltrados.length === 0) {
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

function atualizarAreaCarregarMais(mostrar) {
    var area = document.getElementById("area-carregar-mais");

    if (!area) {
        return;
    }

    area.hidden = !mostrar;
}

function criarCardProduto(produto, posicao) {
    var card = document.createElement("article");

    card.className = "card-produto";
    card.setAttribute("data-posicao", String(posicao));

    var imagemInicial = obterImagemProduto(
        produto,
        produto.cores[0]
    );

    var opcoesCores = criarOpcoesSelect(produto.cores);
    var opcoesTamanhos = criarOpcoesSelect(produto.tamanhos);

    var selo = produto.destaque
        ? '<span class="selo-produto">Destaque</span>'
        : "";

    var descricao = produto.descricao
        ? '<p class="produto-descricao">' +
          escaparHtml(produto.descricao) +
          "</p>"
        : "";

    card.innerHTML = [
        '<div class="produto-imagem">',
            '<img',
                ' src="', escaparHtml(imagemInicial), '"',
                ' alt="', escaparHtml(produto.nome), '"',
                ' loading="lazy"',
                ' decoding="async"',
                ' width="600"',
                ' height="800"',
            ">",
            selo,
        "</div>",

        '<div class="produto-conteudo">',
            '<span class="produto-linha produto-linha-' +
                normalizarClasse(produto.linha) +
            '">',
                "Linha ",
                escaparHtml(produto.linha),
            "</span>",

            '<span class="produto-categoria">',
                escaparHtml(produto.categoria),
            "</span>",

            '<h3 class="produto-titulo">',
                escaparHtml(produto.nome),
            "</h3>",

            '<p class="produto-codigo">',
                "Código: ",
                escaparHtml(produto.codigo || produto.id),
            "</p>",

            descricao,

            '<div class="opcoes-produto">',
                '<div class="opcao-produto">',
                    "<label>Cor</label>",
                    '<select class="selecao-cor" aria-label="Escolher cor">',
                        opcoesCores,
                    "</select>",
                "</div>",

                '<div class="opcao-produto">',
                    "<label>Tamanho</label>",
                    '<select class="selecao-tamanho" aria-label="Escolher tamanho">',
                        opcoesTamanhos,
                    "</select>",
                "</div>",

                '<div class="opcao-produto">',
                    "<label>Quantidade</label>",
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

            '<button type="button" class="botao produto-adicionar">',
                "Adicionar ao pedido",
            "</button>",
        "</div>"
    ].join("");

    var imagem = card.querySelector("img");
    var selecaoCor = card.querySelector(".selecao-cor");
    var selecaoTamanho = card.querySelector(".selecao-tamanho");
    var selecaoQuantidade = card.querySelector(
        ".selecao-quantidade"
    );
    var botaoAdicionar = card.querySelector(
        ".produto-adicionar"
    );

    imagem.addEventListener("error", function () {
        imagem.src = criarImagemSubstituta(produto.nome);
    });

    selecaoCor.addEventListener("change", function () {
        imagem.src = obterImagemProduto(
            produto,
            selecaoCor.value
        );
    });

    botaoAdicionar.addEventListener("click", function () {
        var quantidade = limitarQuantidade(
            selecaoQuantidade.value
        );

        selecaoQuantidade.value = quantidade;

        adicionarAoCarrinho({
            id: produto.id,
            codigo: produto.codigo,
            nome: produto.nome,
            linha: produto.linha,
            categoria: produto.categoria,
            vendedora: obterVendedoraOrigem(),
            cor: selecaoCor.value,
            tamanho: selecaoTamanho.value,
            quantidade: quantidade,
            imagem: obterImagemProduto(
                produto,
                selecaoCor.value
            )
        });
    });

    return card;
}

function criarOpcoesSelect(valores) {
    var partes = [];

    for (var i = 0; i < valores.length; i += 1) {
        partes.push(
            '<option value="' +
            escaparHtml(valores[i]) +
            '">' +
            escaparHtml(valores[i]) +
            "</option>"
        );
    }

    return partes.join("");
}

function obterImagemProduto(produto, cor) {
    for (var i = 0; i < produto.variacoes.length; i += 1) {
        var variacao = produto.variacoes[i];

        if (
            variacao &&
            normalizarTexto(variacao.cor) === normalizarTexto(cor) &&
            variacao.imagem
        ) {
            return textoSeguro(variacao.imagem);
        }
    }

    if (produto.imagem) {
        return produto.imagem;
    }

    return criarImagemSubstituta(produto.nome);
}

/*
|--------------------------------------------------------------------------
| Carrinho
|--------------------------------------------------------------------------
*/

function adicionarAoCarrinho(novoItem) {
    var carrinho = obterCarrinho();
    var chaveNovoItem = criarChaveItem(novoItem);
    var itemExistente = null;

    for (var i = 0; i < carrinho.length; i += 1) {
        if (criarChaveItem(carrinho[i]) === chaveNovoItem) {
            itemExistente = carrinho[i];
            break;
        }
    }

    if (itemExistente) {
        itemExistente.quantidade = limitarQuantidade(
            Number(itemExistente.quantidade) +
            Number(novoItem.quantidade)
        );
    } else {
        carrinho.push(novoItem);
    }

    salvarCarrinho(carrinho);
    atualizarContadoresCarrinho();

    mostrarNotificacao(
        novoItem.nome + " foi adicionado ao pedido."
    );
}

function obterCarrinho() {
    var conteudoSalvo = lerArmazenamento(
        "local",
        CHAVE_CARRINHO
    );

    if (!conteudoSalvo) {
        return [];
    }

    try {
        var carrinho = JSON.parse(conteudoSalvo);

        return Array.isArray(carrinho) ? carrinho : [];
    } catch (erro) {
        if (window.console && console.error) {
            console.error("Erro ao carregar o carrinho:", erro);
        }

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
    return [
        textoSeguro(item.id),
        textoSeguro(item.cor),
        textoSeguro(item.tamanho)
    ].join("__");
}

function atualizarContadoresCarrinho() {
    var carrinho = obterCarrinho();
    var quantidadeTotal = 0;

    for (var i = 0; i < carrinho.length; i += 1) {
        quantidadeTotal += limitarQuantidade(
            carrinho[i].quantidade
        );
    }

    var contadores = document.querySelectorAll(
        "[data-contador-carrinho]"
    );

    for (var j = 0; j < contadores.length; j += 1) {
        contadores[j].textContent = quantidadeTotal;
    }
}

/*
|--------------------------------------------------------------------------
| Página do carrinho
|--------------------------------------------------------------------------
*/

function iniciarPaginaCarrinho() {
    carregarDadosCliente();
    configurarDadosCliente();
    configurarBotoesCarrinho();
    renderizarCarrinho();
}

function configurarDadosCliente() {
    var ids = [
        "nome-cliente",
        "loja-cliente",
        "cidade-cliente"
    ];

    for (var i = 0; i < ids.length; i += 1) {
        var campo = document.getElementById(ids[i]);

        if (campo) {
            campo.addEventListener("input", salvarDadosCliente);
        }
    }
}

function carregarDadosCliente() {
    var dadosSalvos = lerArmazenamento(
        "local",
        CHAVE_CLIENTE
    );

    if (!dadosSalvos) {
        return;
    }

    try {
        var dados = JSON.parse(dadosSalvos);

        definirValorCampo("nome-cliente", dados.nome || "");
        definirValorCampo("loja-cliente", dados.loja || "");
        definirValorCampo("cidade-cliente", dados.cidade || "");
    } catch (erro) {
        if (window.console && console.error) {
            console.error(
                "Erro ao carregar os dados da cliente:",
                erro
            );
        }
    }
}

function definirValorCampo(id, valor) {
    var campo = document.getElementById(id);

    if (campo) {
        campo.value = valor;
    }
}

function obterDadosCliente() {
    var campoNome = document.getElementById("nome-cliente");
    var campoLoja = document.getElementById("loja-cliente");
    var campoCidade = document.getElementById("cidade-cliente");

    return {
        nome: campoNome ? campoNome.value.trim() : "",
        loja: campoLoja ? campoLoja.value.trim() : "",
        cidade: campoCidade ? campoCidade.value.trim() : ""
    };
}

function salvarDadosCliente() {
    gravarArmazenamento(
        "local",
        CHAVE_CLIENTE,
        JSON.stringify(obterDadosCliente())
    );
}

function configurarBotoesCarrinho() {
    var botaoFinalizar = document.getElementById(
        "finalizar-pedido"
    );
    var botaoLimpar = document.getElementById(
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
    var lista = document.getElementById("itens-carrinho");
    var carrinhoVazio = document.getElementById(
        "carrinho-vazio"
    );
    var botaoFinalizar = document.getElementById(
        "finalizar-pedido"
    );
    var botaoLimpar = document.getElementById(
        "limpar-carrinho"
    );

    if (!lista || !carrinhoVazio) {
        return;
    }

    var carrinho = obterCarrinho();

    lista.innerHTML = "";

    if (carrinho.length === 0) {
        carrinhoVazio.hidden = false;

        if (botaoFinalizar) {
            botaoFinalizar.disabled = true;
        }

        if (botaoLimpar) {
            botaoLimpar.disabled = true;
        }

        atualizarResumoCarrinho([]);
        atualizarContadoresCarrinho();
        return;
    }

    carrinhoVazio.hidden = true;

    if (botaoFinalizar) {
        botaoFinalizar.disabled = false;
    }

    if (botaoLimpar) {
        botaoLimpar.disabled = false;
    }

    var fragmento = document.createDocumentFragment();

    for (var i = 0; i < carrinho.length; i += 1) {
        fragmento.appendChild(
            criarElementoItemCarrinho(carrinho[i])
        );
    }

    lista.appendChild(fragmento);

    atualizarResumoCarrinho(carrinho);
    atualizarContadoresCarrinho();
}

function criarElementoItemCarrinho(item) {
    var artigo = document.createElement("article");
    var quantidade = limitarQuantidade(item.quantidade);

    artigo.className = "item-carrinho";

    artigo.innerHTML = [
        '<div class="item-carrinho-imagem">',
            '<img',
                ' src="', escaparHtml(item.imagem || ""), '"',
                ' alt="', escaparHtml(item.nome), '"',
                ' loading="lazy"',
                ' decoding="async"',
                ' width="300"',
                ' height="400"',
            ">",
        "</div>",

        '<div class="item-carrinho-info">',
            "<h3>", escaparHtml(item.nome), "</h3>",

            '<p class="item-carrinho-codigo">',
                "Código: ",
                escaparHtml(item.codigo || item.id),
            "</p>",

            '<div class="item-carrinho-variacoes">',
                "<span>Cor: <strong>",
                    escaparHtml(item.cor),
                "</strong></span>",

                "<span>Linha: <strong>",
                    escaparHtml(item.linha || "Conforte"),
                "</strong></span>",

                "<span>Tamanho: <strong>",
                    escaparHtml(item.tamanho),
                "</strong></span>",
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
                ">−</button>",

                '<input',
                    ' type="number"',
                    ' class="quantidade-carrinho"',
                    ' value="', quantidade, '"',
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
                ">+</button>",
            "</div>",

            '<button type="button" class="remover-item">',
                "Remover",
            "</button>",
        "</div>"
    ].join("");

    var imagem = artigo.querySelector("img");
    var campoQuantidade = artigo.querySelector(
        ".quantidade-carrinho"
    );
    var botaoDiminuir = artigo.querySelector(
        ".diminuir-quantidade"
    );
    var botaoAumentar = artigo.querySelector(
        ".aumentar-quantidade"
    );
    var botaoRemover = artigo.querySelector(".remover-item");

    var chaveItem = criarChaveItem(item);

    imagem.addEventListener("error", function () {
        imagem.src = criarImagemSubstituta(item.nome);
    });

    botaoDiminuir.addEventListener("click", function () {
        alterarQuantidadeItem(
            chaveItem,
            limitarQuantidade(campoQuantidade.value) - 1
        );
    });

    botaoAumentar.addEventListener("click", function () {
        alterarQuantidadeItem(
            chaveItem,
            limitarQuantidade(campoQuantidade.value) + 1
        );
    });

    campoQuantidade.addEventListener("change", function () {
        alterarQuantidadeItem(
            chaveItem,
            campoQuantidade.value
        );
    });

    botaoRemover.addEventListener("click", function () {
        removerItemCarrinho(chaveItem);
    });

    return artigo;
}

function alterarQuantidadeItem(chaveItem, quantidade) {
    var carrinho = obterCarrinho();

    for (var i = 0; i < carrinho.length; i += 1) {
        if (criarChaveItem(carrinho[i]) === chaveItem) {
            carrinho[i].quantidade = limitarQuantidade(
                quantidade
            );
            break;
        }
    }

    salvarCarrinho(carrinho);
    renderizarCarrinho();
}

function removerItemCarrinho(chaveItem) {
    var carrinho = obterCarrinho();
    var carrinhoAtualizado = [];

    for (var i = 0; i < carrinho.length; i += 1) {
        if (criarChaveItem(carrinho[i]) !== chaveItem) {
            carrinhoAtualizado.push(carrinho[i]);
        }
    }

    salvarCarrinho(carrinhoAtualizado);
    renderizarCarrinho();

    mostrarNotificacao("Produto removido do pedido.");
}

function limparCarrinho() {
    var carrinho = obterCarrinho();

    if (carrinho.length === 0) {
        return;
    }

    var confirmou = window.confirm(
        "Deseja remover todos os produtos do pedido?"
    );

    if (!confirmou) {
        return;
    }

    removerArmazenamento("local", CHAVE_CARRINHO);
    renderizarCarrinho();

    mostrarNotificacao(
        "Todos os produtos foram removidos."
    );
}

function atualizarResumoCarrinho(carrinho) {
    var totalItens = 0;

    for (var i = 0; i < carrinho.length; i += 1) {
        totalItens += limitarQuantidade(
            carrinho[i].quantidade
        );
    }

    var elementoTotalItens = document.getElementById(
        "total-itens"
    );

    if (elementoTotalItens) {
        elementoTotalItens.textContent = totalItens;
    }

    /*
     * Compatibilidade com uma versão antiga do carrinho.html:
     * se ainda existir uma linha de valor, ela será escondida.
     */
    var elementoTotalPedido = document.getElementById(
        "total-pedido"
    );

    if (elementoTotalPedido) {
        var linha = elementoTotalPedido.parentNode;

        if (linha) {
            linha.hidden = true;
        }
    }
}

/*
|--------------------------------------------------------------------------
| Finalização do pedido
|--------------------------------------------------------------------------
*/

function finalizarPedido() {
    var carrinho = obterCarrinho();

    if (carrinho.length === 0) {
        mostrarNotificacao(
            "Adicione produtos antes de finalizar.",
            true
        );
        return;
    }

    var cliente = obterDadosCliente();

    if (!cliente.nome) {
        var campoNome = document.getElementById(
            "nome-cliente"
        );

        if (campoNome) {
            campoNome.focus();
        }

        mostrarNotificacao(
            "Informe seu nome antes de enviar o pedido.",
            true
        );
        return;
    }

    salvarDadosCliente();

    var totalItens = 0;
    var linhas = [];

    linhas.push("Olá! Vim pelo catálogo da Flor de Pequi.");
    linhas.push("");
    linhas.push("*DADOS DA CLIENTE*");
    linhas.push("Nome: " + cliente.nome);

    if (cliente.loja) {
        linhas.push("Loja: " + cliente.loja);
    }

    if (cliente.cidade) {
        linhas.push("Cidade: " + cliente.cidade);
    }

    linhas.push("");
    linhas.push("*PRODUTOS SELECIONADOS*");
    linhas.push("");

    for (var i = 0; i < carrinho.length; i += 1) {
        var item = carrinho[i];
        var quantidade = limitarQuantidade(item.quantidade);

        totalItens += quantidade;

        linhas.push((i + 1) + ". *" + item.nome + "*");
        linhas.push("Código: " + (item.codigo || item.id));
        linhas.push("Linha: " + (item.linha || "Conforte"));
        linhas.push("Cor: " + item.cor);
        linhas.push("Tamanho: " + item.tamanho);
        linhas.push("Quantidade: " + quantidade);
        linhas.push("");
    }

    linhas.push("*Total de peças: " + totalItens + "*");
    linhas.push("");
    linhas.push(
        "Gostaria de receber as condições para revendedora, " +
        "confirmar a disponibilidade e finalizar o pedido."
    );

    var mensagem = linhas.join("\n");

    var separador =
        URL_ATENDIMENTO.indexOf("?") === -1 ? "?" : "&";

    var destino =
        URL_ATENDIMENTO +
        separador +
        "pedido=" +
        encodeURIComponent(mensagem) +
        "&origem=catalogo";

    var vendedoraOrigem = obterVendedoraOrigem();

    if (!vendedoraOrigem) {
        for (var indiceItem = 0; indiceItem < carrinho.length; indiceItem += 1) {
            vendedoraOrigem = normalizarIdentificadorVendedora(
                carrinho[indiceItem].vendedora
            );

            if (vendedoraOrigem) {
                break;
            }
        }
    }

    if (vendedoraOrigem) {
        destino +=
            "&vendedora=" +
            encodeURIComponent(vendedoraOrigem);
    }

    /*
     * Limpa somente os produtos antes de abrir o WhatsApp.
     * Os dados da cliente e a vendedora de origem permanecem salvos.
     */
    removerArmazenamento("local", CHAVE_CARRINHO);
    removerArmazenamento("session", CHAVE_PEDIDO_PENDENTE);

    atualizarContadoresCarrinho();

    if (
        obterPaginaAtual() === "carrinho" &&
        document.getElementById("itens-carrinho")
    ) {
        renderizarCarrinho();
    }

    var botaoFinalizar = document.getElementById(
        "finalizar-pedido"
    );

    if (botaoFinalizar) {
        botaoFinalizar.disabled = true;
        botaoFinalizar.textContent =
            "Abrindo o WhatsApp...";
    }

    window.location.href = destino;
}

/*
|--------------------------------------------------------------------------
| Retorno do WhatsApp
|--------------------------------------------------------------------------
*/

function verificarRetornoDoWhatsapp() {
    /*
     * Compatibilidade com pedidos iniciados em versões antigas:
     * remove a marca pendente sem exibir confirmação.
     *
     * Na versão atual, o carrinho já é limpo no momento
     * em que a cliente clica para abrir o WhatsApp.
     */
    removerArmazenamento(
        "session",
        CHAVE_PEDIDO_PENDENTE
    );

    atualizarContadoresCarrinho();

    if (
        obterPaginaAtual() === "carrinho" &&
        document.getElementById("itens-carrinho")
    ) {
        renderizarCarrinho();
    }
}

/*
|--------------------------------------------------------------------------
| Armazenamento com proteção contra bloqueios do navegador
|--------------------------------------------------------------------------
*/

function obterMemoria(tipo) {
    return tipo === "session" ? memoriaSessao : memoriaLocal;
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

function lerArmazenamento(tipo, chave) {
    var memoria = obterMemoria(tipo);
    var armazenamento = obterArmazenamento(tipo);

    if (armazenamento) {
        try {
            var valor = armazenamento.getItem(chave);

            if (valor !== null) {
                return valor;
            }
        } catch (erro) {
            /* Usa a memória temporária abaixo. */
        }
    }

    return Object.prototype.hasOwnProperty.call(memoria, chave)
        ? memoria[chave]
        : null;
}

function gravarArmazenamento(tipo, chave, valor) {
    var memoria = obterMemoria(tipo);
    var armazenamento = obterArmazenamento(tipo);

    memoria[chave] = valor;

    if (!armazenamento) {
        return;
    }

    try {
        armazenamento.setItem(chave, valor);
    } catch (erro) {
        /*
         * Em modo privado ou com armazenamento bloqueado,
         * o catálogo continua funcionando nesta página.
         */
    }
}

function removerArmazenamento(tipo, chave) {
    var memoria = obterMemoria(tipo);
    var armazenamento = obterArmazenamento(tipo);

    if (Object.prototype.hasOwnProperty.call(memoria, chave)) {
        delete memoria[chave];
    }

    if (!armazenamento) {
        return;
    }

    try {
        armazenamento.removeItem(chave);
    } catch (erro) {
        /* O item já foi removido da memória temporária. */
    }
}

/*
|--------------------------------------------------------------------------
| Funções auxiliares
|--------------------------------------------------------------------------
*/

function limitarQuantidade(valor) {
    var quantidade = parseInt(valor, 10);

    if (isNaN(quantidade) || quantidade < 1) {
        return 1;
    }

    return Math.min(quantidade, 999);
}

function textoSeguro(valor) {
    return valor === null || typeof valor === "undefined"
        ? ""
        : String(valor);
}

function normalizarTexto(texto) {
    var resultado = textoSeguro(texto).toLowerCase();

    if (typeof resultado.normalize === "function") {
        resultado = resultado
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");
    }

    return resultado.trim();
}

function normalizarClasse(valor) {
    return normalizarTexto(valor)
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

function escaparHtml(valor) {
    return textoSeguro(valor)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function mostrarNotificacao(mensagem, erro) {
    var notificacao = document.getElementById("notificacao");

    if (!notificacao) {
        return;
    }

    window.clearTimeout(tempoNotificacao);

    notificacao.textContent = mensagem;
    notificacao.className = erro
        ? "notificacao erro visivel"
        : "notificacao visivel";

    tempoNotificacao = window.setTimeout(function () {
        notificacao.className = "notificacao";
    }, 3000);
}

function criarImagemSubstituta(nomeProduto) {
    var nomeSeguro = escaparTextoSvg(
        nomeProduto || "Flor de Pequi"
    );

    var svg = [
        '<svg xmlns="http://www.w3.org/2000/svg"',
        ' width="600" height="800" viewBox="0 0 600 800">',
        '<rect width="600" height="800" fill="#f2e6dc"/>',
        '<text x="300" y="365" text-anchor="middle"',
        ' font-family="Arial, sans-serif" font-size="34"',
        ' font-weight="700" fill="#7d4b2f">',
        "Flor de Pequi",
        "</text>",
        '<text x="300" y="420" text-anchor="middle"',
        ' font-family="Arial, sans-serif" font-size="22"',
        ' fill="#706761">',
        nomeSeguro,
        "</text>",
        '<text x="300" y="470" text-anchor="middle"',
        ' font-family="Arial, sans-serif" font-size="18"',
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
