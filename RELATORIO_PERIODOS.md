# Relatório semanal e por período

O relatório fica abaixo dos filtros comerciais. Ele considera a base permitida para o usuário e os filtros de vendedor, etapa, segmento, serviço e busca. Seu período é independente do mês de fechamento da lista principal e dos indicadores gerais.

## Períodos e comparação

- Esta semana: segunda-feira até hoje; compara com os mesmos dias da semana anterior.
- Semana passada: segunda-feira a domingo; compara com a semana completa anterior.
- Este mês: primeiro dia até hoje; compara com os mesmos dias do mês anterior, limitando o fim ao último dia existente nesse mês.
- Personalizado: início e fim inclusivos; compara com o intervalo imediatamente anterior de mesma duração.
- Datas de timestamps são interpretadas em `America/Sao_Paulo`. Datas de calendário registradas como `YYYY-MM-DD` mantêm seu dia.

## Definições

- **Criadas:** data `created_at` do cadastro no banco, mapeada como `createdAt`. Não é a data editável de entrada no funil. Registros locais antigos sem criação conhecida são excluídos desse contador e sinalizados.
- **Propostas enviadas:** primeira data registrada em `stageHistory["Proposta Enviada"]`. Cada oportunidade conta uma vez, mesmo que depois avance de etapa. Não se presume envio de propostas sem data registrada.
- **Ganhas/perdidas:** oportunidades atualmente nessas situações com `closedAt` dentro do período. Não é uma contagem de todos os fechamentos históricos: se uma oportunidade for reaberta, deixa de compor esse fechamento.
- **Win rate:** ganhos divididos por ganhos mais perdas no período. Não representa conversão de uma mesma coorte de propostas. A comparação é em pontos percentuais.
- **Bruto e fee das propostas:** valores atuais das oportunidades que tiveram primeiro envio no período.
- **Fee ganho/perdido:** valores atuais dos respectivos fechamentos. Os valores financeiros são separados por BRL, USD e EUR, sem conversão cambial nem soma entre moedas.
- **Fees pendentes:** ficam explicitamente sinalizados como totais parciais. Fee zero informado é distinto de fee ausente.
- **Variação:** atual menos anterior; a variação percentual fica sem base quando o anterior é zero.

Os números utilizam o estado e os valores atuais das cotações. O CRM não mantém snapshots financeiros por evento; o relatório não reconstrói preços históricos.

## Excel

Administradores e gestores podem exportar este relatório em `.xlsx`. O arquivo contém resumo e comparação, evolução semanal, oportunidades do período atual e do anterior. As abas de detalhe usam o critério escolhido: criação, primeiro envio ou fechamento. As datas de criação e primeiro envio também aparecem em colunas próprias.

O relatório é adicionado sem alterar o comportamento da exportação geral existente.

## Implantação e validação

Não é necessário executar SQL: `created_at` e `stage_history` já existem. A data de criação é lida do banco e não é enviada em atualizações. Editar dados de um registro antigo não cria datas fictícias de envio ou fechamento; novas mudanças de etapa usam a data de São Paulo.

Validação: `npm test` e `npm run build`. Os testes cobrem períodos, comparações, viradas de mês/ano, anos bissextos, fuso, datas ausentes, distinção entre eventos, valores por moeda, reconciliação semanal, preservação de datas e exportação.
