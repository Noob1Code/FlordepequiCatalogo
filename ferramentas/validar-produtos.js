#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const ARQUIVO_PADRAO = path.resolve(__dirname, "../catalogo/dados/produtos.json");

const CAMPOS_PRECO = new Set([
  "preco", "preço", "price", "valor", "valorunitario", "valor_unitario",
  "precoatacado", "preco_atacado", "precovarejo", "preco_varejo", "desconto"
]);

function texto(valor) {
  return typeof valor === "string" ? valor.trim() : "";
}

function normalizarChave(valor) {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function procurarCamposDePreco(valor, caminho, erros) {
  if (Array.isArray(valor)) {
    valor.forEach((item, i) => procurarCamposDePreco(item, `${caminho}[${i}]`, erros));
    return;
  }
  if (!valor || typeof valor !== "object") return;

  for (const campo of Object.keys(valor)) {
    const simples = campo.toLowerCase();
    const norm = normalizarChave(campo);
    if (CAMPOS_PRECO.has(simples) || CAMPOS_PRECO.has(norm)) {
      erros.push(`${caminho}.${campo}: campo de preço/valor comercial é proibido no JSON público.`);
    }
    procurarCamposDePreco(valor[campo], `${caminho}.${campo}`, erros);
  }
}

function validarCatalogo(produtos) {
  const erros = [];
  const avisos = [];

  if (!Array.isArray(produtos)) {
    return { valido: false, erros: ["A raiz deve ser um array."], avisos, resumo: {} };
  }

  procurarCamposDePreco(produtos, "produtos", erros);

  const idsProduto = new Set();
  const codigos = new Set();
  const skus = new Set();
  let totalVisuais = 0;
  let totalVariacoes = 0;

  produtos.forEach((produto, ip) => {
    const base = `produto[${ip}]`;

    if (!produto || typeof produto !== "object" || Array.isArray(produto)) {
      erros.push(`${base}: produto inválido.`);
      return;
    }

    const camposProduto = new Set([
      "id", "codigo", "nome", "linha", "categoria", "descricao",
      "composicao", "destaque", "opcoesVisuais", "variacoes"
    ]);

    Object.keys(produto).forEach((campo) => {
      if (!camposProduto.has(campo)) {
        erros.push(`${base}.${campo}: campo não permitido no modelo corrigido.`);
      }
    });

    ["id", "codigo", "nome", "linha", "categoria", "descricao"].forEach((campo) => {
      if (!texto(produto[campo])) erros.push(`${base}.${campo}: obrigatório.`);
    });

    if (texto(produto.id) && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(produto.id)) {
      erros.push(`${base}.id: formato inválido.`);
    }

    if (idsProduto.has(produto.id)) erros.push(`${base}.id: ID duplicado "${produto.id}".`);
    idsProduto.add(produto.id);

    if (codigos.has(produto.codigo)) erros.push(`${base}.codigo: código duplicado "${produto.codigo}".`);
    codigos.add(produto.codigo);

    if (typeof produto.destaque !== "boolean") {
      erros.push(`${base}.destaque: deve ser booleano.`);
    }

    if ("composicao" in produto && !texto(produto.composicao)) {
      erros.push(`${base}.composicao: se informado, não pode ser vazio.`);
    }

    if (!Array.isArray(produto.opcoesVisuais) || produto.opcoesVisuais.length === 0) {
      erros.push(`${base}.opcoesVisuais: informe ao menos uma opção visual.`);
      return;
    }

    const idsVisuais = new Set();
    const chavesVisuais = new Set();

    produto.opcoesVisuais.forEach((visual, iv) => {
      totalVisuais++;
      const vb = `${base}.opcoesVisuais[${iv}]`;

      if (!visual || typeof visual !== "object" || Array.isArray(visual)) {
        erros.push(`${vb}: opção visual inválida.`);
        return;
      }

      const permitidos = new Set(["id", "cor", "tipo", "imagem"]);
      Object.keys(visual).forEach((campo) => {
        if (!permitidos.has(campo)) erros.push(`${vb}.${campo}: campo não permitido.`);
      });

      ["id", "cor", "imagem"].forEach((campo) => {
        if (!texto(visual[campo])) erros.push(`${vb}.${campo}: obrigatório.`);
      });

      if ("tipo" in visual && !texto(visual.tipo)) {
        erros.push(`${vb}.tipo: se informado, não pode ser vazio.`);
      }

      if (texto(visual.id) && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(visual.id)) {
        erros.push(`${vb}.id: formato inválido.`);
      }

      if (idsVisuais.has(visual.id)) {
        erros.push(`${vb}.id: opção visual duplicada "${visual.id}".`);
      }
      idsVisuais.add(visual.id);

      const chaveVisual = [
        normalizarChave(visual.cor),
        normalizarChave(visual.tipo || "")
      ].join("|");

      if (chavesVisuais.has(chaveVisual)) {
        erros.push(`${vb}: cor+tipo visual duplicados no produto.`);
      }
      chavesVisuais.add(chaveVisual);

      if (texto(visual.imagem) && !/^imagens\/.+\.webp$/i.test(visual.imagem)) {
        erros.push(`${vb}.imagem: deve apontar para imagens/.../*.webp.`);
      }
    });

    if (!Array.isArray(produto.variacoes) || produto.variacoes.length === 0) {
      erros.push(`${base}.variacoes: informe ao menos uma variação comercial.`);
      return;
    }

    const combinacoes = new Set();

    produto.variacoes.forEach((variacao, iv) => {
      totalVariacoes++;
      const vb = `${base}.variacoes[${iv}]`;

      if (!variacao || typeof variacao !== "object" || Array.isArray(variacao)) {
        erros.push(`${vb}: variação inválida.`);
        return;
      }

      const permitidos = new Set(["sku", "opcaoVisual", "tamanho", "disponivel"]);
      Object.keys(variacao).forEach((campo) => {
        if (!permitidos.has(campo)) erros.push(`${vb}.${campo}: campo não permitido.`);
      });

      ["sku", "opcaoVisual", "tamanho"].forEach((campo) => {
        if (!texto(variacao[campo])) erros.push(`${vb}.${campo}: obrigatório.`);
      });

      if (typeof variacao.disponivel !== "boolean") {
        erros.push(`${vb}.disponivel: deve ser booleano.`);
      }

      if (texto(variacao.sku) && !/^FP-[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(variacao.sku)) {
        erros.push(`${vb}.sku: formato inválido "${variacao.sku}".`);
      }

      if (skus.has(variacao.sku)) {
        erros.push(`${vb}.sku: SKU global duplicado "${variacao.sku}".`);
      }
      skus.add(variacao.sku);

      if (texto(variacao.opcaoVisual) && !idsVisuais.has(variacao.opcaoVisual)) {
        erros.push(`${vb}.opcaoVisual: referência inexistente "${variacao.opcaoVisual}".`);
      }

      const combinacao = `${variacao.opcaoVisual}|${normalizarChave(variacao.tamanho)}`;
      if (combinacoes.has(combinacao)) {
        erros.push(`${vb}: combinação opção visual+tamanho duplicada.`);
      }
      combinacoes.add(combinacao);

      if (variacao.disponivel === false) {
        avisos.push(`${vb}: SKU indisponível deverá ser desabilitado na interface.`);
      }
    });
  });

  return {
    valido: erros.length === 0,
    erros,
    avisos,
    resumo: {
      produtos: produtos.length,
      opcoesVisuais: totalVisuais,
      variacoes: totalVariacoes,
      skusUnicos: skus.size
    }
  };
}

function main() {
  const arquivo = path.resolve(process.argv[2] || ARQUIVO_PADRAO);
  let dados;

  try {
    dados = JSON.parse(fs.readFileSync(arquivo, "utf8"));
  } catch (erro) {
    console.error(`ERRO ao ler/interpretar ${arquivo}`);
    console.error(erro.message);
    process.exit(1);
  }

  const r = validarCatalogo(dados);

  console.log(`Arquivo: ${arquivo}`);
  console.log(`Produtos: ${r.resumo.produtos ?? 0}`);
  console.log(`Opções visuais/imagens: ${r.resumo.opcoesVisuais ?? 0}`);
  console.log(`Variações/SKUs: ${r.resumo.variacoes ?? 0}`);

  if (r.avisos.length) {
    console.log("\nAvisos:");
    r.avisos.forEach((a) => console.log(`- ${a}`));
  }

  if (!r.valido) {
    console.error(`\nFALHA: ${r.erros.length} erro(s):`);
    r.erros.forEach((e) => console.error(`- ${e}`));
    process.exit(1);
  }

  console.log("\nOK: produtos.json válido para a Fase 1 corrigida.");
}

if (require.main === module) main();
module.exports = { validarCatalogo };
