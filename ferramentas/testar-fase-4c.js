#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const arquivo = path.resolve(
    __dirname,
    "../catalogo/js/catalogo.js"
);

if (!fs.existsSync(arquivo)) {
    console.error(
        "ERRO: catalogo/js/catalogo.js não encontrado."
    );

    process.exit(1);
}

const codigo =
    fs.readFileSync(
        arquivo,
        "utf8"
    );

let passou = 0;
let falhou = 0;


function teste(
    nome,
    condicao
) {
    if (condicao) {
        passou += 1;
        console.log(
            "OK   " + nome
        );
        return;
    }

    falhou += 1;

    console.error(
        "ERRO " + nome
    );
}


teste(
    "quantidade de imagens eager configurada",
    codigo.includes(
        "const QUANTIDADE_IMAGENS_EAGER = 2;"
    )
);


teste(
    "primeira imagem possui posição prioritária",
    codigo.includes(
        "const POSICAO_IMAGEM_PRIORITARIA = 1;"
    )
);


teste(
    "existe política de carregamento do card",
    codigo.includes(
        "function obterPoliticaCarregamentoImagemCard"
    )
);


teste(
    "política utiliza eager",
    codigo.includes(
        '? "eager"'
    ) ||
    codigo.includes(
        '? \"eager\"'
    )
);


teste(
    "política mantém lazy loading",
    codigo.includes(
        ': "lazy"'
    ) ||
    codigo.includes(
        ': \"lazy\"'
    )
);


teste(
    "primeira imagem recebe prioridade alta",
    codigo.includes(
        '? "high"'
    ) ||
    codigo.includes(
        '? \"high\"'
    )
);


teste(
    "card possui fetchpriority",
    codigo.includes(
        "fetchpriority"
    )
);


teste(
    "card continua usando decoding async",
    codigo.includes(
        'decoding="async"'
    )
);


teste(
    "JSON usa revalidação de cache",
    codigo.includes(
        'cache: "no-cache"'
    )
);


teste(
    "JSON não usa mais no-store",
    !codigo.includes(
        'cache: "no-store"'
    )
);


try {
    new vm.Script(
        codigo,
        {
            filename:
                "catalogo.js"
        }
    );

    teste(
        "JavaScript possui sintaxe válida",
        true
    );
} catch (erro) {
    teste(
        "JavaScript possui sintaxe válida",
        false
    );

    console.error(
        "\n" + erro.message
    );
}


console.log(
    "\nResultado: " +
    passou +
    " passou / " +
    falhou +
    " falhou."
);


process.exit(
    falhou ? 1 : 0
);