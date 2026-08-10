#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const { validarCatalogo } = require("./validar-produtos.js");

const arquivo = path.resolve(
  __dirname,
  "../catalogo/dados/produtos.json"
);

const catalogo = JSON.parse(
  fs.readFileSync(arquivo, "utf8")
);

let passou = 0;
let falhou = 0;

function teste(nome, fn) {
  try {
    fn();

    passou++;

    console.log(`OK  ${nome}`);
  } catch (erro) {
    falhou++;

    console.error(`ERRO ${nome}`);
    console.error(`     ${erro.message}`);
  }
}

function afirmar(condicao, mensagem) {
  if (!condicao) {
    throw new Error(mensagem);
  }
}

function clone(valor) {
  return JSON.parse(
    JSON.stringify(valor)
  );
}

function totalSkus(catalogo) {
  return catalogo.reduce(
    (total, produto) => {
      if (!Array.isArray(produto.variacoes)) {
        return total;
      }

      return total + produto.variacoes.length;
    },
    0
  );
}

function totalOpcoesVisuais(catalogo) {
  return catalogo.reduce(
    (total, produto) => {
      if (!Array.isArray(produto.opcoesVisuais)) {
        return total;
      }

      return total + produto.opcoesVisuais.length;
    },
    0
  );
}

/*
|--------------------------------------------------------------------------
| TESTE 1
|--------------------------------------------------------------------------
| O catálogo inteiro deve passar pelo validador principal.
|--------------------------------------------------------------------------
*/

teste(
  "catálogo completo é válido",
  () => {
    const resultado = validarCatalogo(catalogo);

    afirmar(
      resultado.valido,
      resultado.erros.join("\n")
    );
  }
);

/*
|--------------------------------------------------------------------------
| TESTE 2
|--------------------------------------------------------------------------
| Não usamos mais uma quantidade fixa de produtos.
| O catálogo precisa apenas possuir pelo menos um produto.
|--------------------------------------------------------------------------
*/

teste(
  "catálogo possui pelo menos um produto",
  () => {
    afirmar(
      Array.isArray(catalogo),
      "A raiz do catálogo não é um array."
    );

    afirmar(
      catalogo.length > 0,
      "O catálogo está vazio."
    );
  }
);

/*
|--------------------------------------------------------------------------
| TESTE 3
|--------------------------------------------------------------------------
| Cada produto deve possuir pelo menos:
|
| - uma opção visual
| - uma variação/SKU
|--------------------------------------------------------------------------
*/

teste(
  "todos os produtos possuem ao menos uma opção visual e um SKU",
  () => {
    catalogo.forEach((produto) => {
      afirmar(
        Array.isArray(produto.opcoesVisuais) &&
          produto.opcoesVisuais.length > 0,
        `${produto.nome}: nenhuma opção visual cadastrada.`
      );

      afirmar(
        Array.isArray(produto.variacoes) &&
          produto.variacoes.length > 0,
        `${produto.nome}: nenhum SKU cadastrado.`
      );
    });
  }
);

/*
|--------------------------------------------------------------------------
| TESTE 4
|--------------------------------------------------------------------------
| Todos os SKUs precisam ser únicos em TODO o catálogo.
|--------------------------------------------------------------------------
*/

teste(
  "todos os SKUs são globalmente únicos",
  () => {
    const skus = catalogo.flatMap(
      (produto) =>
        produto.variacoes.map(
          (variacao) => variacao.sku
        )
    );

    const skusUnicos = new Set(skus);

    afirmar(
      skusUnicos.size === skus.length,
      "Há SKU duplicado no catálogo."
    );
  }
);

/*
|--------------------------------------------------------------------------
| TESTE 5
|--------------------------------------------------------------------------
| A imagem pertence à opção visual.
|
| Ela NÃO deve existir dentro de cada SKU.
|--------------------------------------------------------------------------
*/

teste(
  "imagem existe somente na opção visual, nunca no SKU",
  () => {
    const imagemDentroDeSku = catalogo.some(
      (produto) =>
        produto.variacoes.some(
          (variacao) =>
            Object.prototype.hasOwnProperty.call(
              variacao,
              "imagem"
            )
        )
    );

    afirmar(
      !imagemDentroDeSku,
      "Alguma variação/SKU ainda contém o campo imagem."
    );
  }
);

/*
|--------------------------------------------------------------------------
| TESTE 6
|--------------------------------------------------------------------------
| Todo SKU deve apontar para uma opção visual válida.
|--------------------------------------------------------------------------
*/

teste(
  "todos os SKUs referenciam uma opção visual existente",
  () => {
    catalogo.forEach((produto) => {
      const idsVisuais = new Set(
        produto.opcoesVisuais.map(
          (opcao) => opcao.id
        )
      );

      produto.variacoes.forEach(
        (variacao) => {
          afirmar(
            idsVisuais.has(
              variacao.opcaoVisual
            ),
            `${produto.nome}: ${variacao.sku} referencia opção visual inexistente "${variacao.opcaoVisual}".`
          );
        }
      );
    });
  }
);

/*
|--------------------------------------------------------------------------
| TESTE 7
|--------------------------------------------------------------------------
| O validador precisa rejeitar SKU duplicado.
|--------------------------------------------------------------------------
*/

teste(
  "SKU duplicado é rejeitado",
  () => {
    const copia = clone(catalogo);

    afirmar(
      copia.length > 0,
      "Catálogo insuficiente para executar o teste."
    );

    afirmar(
      copia[0].variacoes.length > 0,
      "O primeiro produto não possui SKUs."
    );

    const skuOriginal =
      copia[0].variacoes[0].sku;

    let variacaoDestino = null;

    if (
      copia.length > 1 &&
      copia[1].variacoes.length > 0
    ) {
      variacaoDestino =
        copia[1].variacoes[0];
    } else if (
      copia[0].variacoes.length > 1
    ) {
      variacaoDestino =
        copia[0].variacoes[1];
    }

    afirmar(
      variacaoDestino !== null,
      "É necessário pelo menos dois SKUs para testar duplicidade."
    );

    variacaoDestino.sku =
      skuOriginal;

    const resultado =
      validarCatalogo(copia);

    afirmar(
      !resultado.valido,
      "O validador aceitou um SKU duplicado."
    );
  }
);

/*
|--------------------------------------------------------------------------
| TESTE 8
|--------------------------------------------------------------------------
| O catálogo é público B2B.
|
| Nenhum preço deve existir no produtos.json.
|--------------------------------------------------------------------------
*/

teste(
  "preço público é rejeitado",
  () => {
    const copia = clone(catalogo);

    copia[0].preco = 99.90;

    const resultado =
      validarCatalogo(copia);

    afirmar(
      !resultado.valido,
      "O validador aceitou um campo de preço."
    );
  }
);

/*
|--------------------------------------------------------------------------
| TESTE 9
|--------------------------------------------------------------------------
| Um SKU não pode apontar para uma opção visual inexistente.
|--------------------------------------------------------------------------
*/

teste(
  "referência visual inexistente é rejeitada",
  () => {
    const copia = clone(catalogo);

    copia[0].variacoes[0].opcaoVisual =
      "opcao-visual-inexistente";

    const resultado =
      validarCatalogo(copia);

    afirmar(
      !resultado.valido,
      "O validador aceitou referência visual inexistente."
    );
  }
);

/*
|--------------------------------------------------------------------------
| TESTE 10
|--------------------------------------------------------------------------
| Dentro de um mesmo produto não pode existir duas vezes:
|
| mesma opção visual + mesmo tamanho
|--------------------------------------------------------------------------
*/

teste(
  "combinação opção visual+tamanho duplicada é rejeitada",
  () => {
    const copia = clone(catalogo);

    const variacaoDuplicada =
      clone(
        copia[0].variacoes[0]
      );

    /*
     * Mudamos apenas o SKU.
     *
     * A opção visual e o tamanho continuam iguais,
     * portanto a combinação continua duplicada.
     */
    variacaoDuplicada.sku +=
      "-TESTE-DUP";

    copia[0].variacoes.push(
      variacaoDuplicada
    );

    const resultado =
      validarCatalogo(copia);

    afirmar(
      !resultado.valido,
      "O validador aceitou combinação opção visual+tamanho duplicada."
    );
  }
);

/*
|--------------------------------------------------------------------------
| TESTE 11
|--------------------------------------------------------------------------
| O campo "tipo" pertence à opção visual.
|
| Exemplo:
|
| Azul + Sem botão
| Azul + Com botão
|
| O tipo não precisa ser repetido dentro de cada SKU.
|--------------------------------------------------------------------------
*/

teste(
  "tipos visuais não são duplicados dentro dos SKUs",
  () => {
    const tipoDentroDoSku =
      catalogo.some(
        (produto) =>
          produto.variacoes.some(
            (variacao) =>
              Object.prototype.hasOwnProperty.call(
                variacao,
                "tipo"
              )
          )
      );

    afirmar(
      !tipoDentroDoSku,
      'O campo "tipo" deve ficar em opcoesVisuais, não em variacoes.'
    );
  }
);

/*
|--------------------------------------------------------------------------
| TESTE 12
|--------------------------------------------------------------------------
| O modelo antigo não pode reaparecer no nível do produto.
|
| Campos antigos:
|
| cores
| tamanhos
| imagem
|--------------------------------------------------------------------------
*/

teste(
  "não existem campos legados no nível do produto",
  () => {
    const possuiCamposLegados =
      catalogo.some(
        (produto) =>
          Object.prototype.hasOwnProperty.call(
            produto,
            "cores"
          ) ||
          Object.prototype.hasOwnProperty.call(
            produto,
            "tamanhos"
          ) ||
          Object.prototype.hasOwnProperty.call(
            produto,
            "imagem"
          )
      );

    afirmar(
      !possuiCamposLegados,
      "Ainda existem campos do modelo antigo no catálogo."
    );
  }
);

/*
|--------------------------------------------------------------------------
| RESUMO
|--------------------------------------------------------------------------
*/

console.log(
  "\nResumo atual do catálogo:"
);

console.log(
  `- Produtos: ${catalogo.length}`
);

console.log(
  `- Opções visuais/imagens: ${totalOpcoesVisuais(
    catalogo
  )}`
);

console.log(
  `- SKUs: ${totalSkus(
    catalogo
  )}`
);

console.log(
  `\nResultado: ${passou} passou / ${falhou} falhou.`
);

/*
|--------------------------------------------------------------------------
| CÓDIGO DE SAÍDA
|--------------------------------------------------------------------------
|
| 0 = todos os testes passaram
| 1 = algum teste falhou
|--------------------------------------------------------------------------
*/

process.exit(
  falhou ? 1 : 0
);