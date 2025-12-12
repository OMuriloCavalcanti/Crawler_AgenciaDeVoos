const { Builder, By, until, Key } = require('selenium-webdriver');
const firefox = require('selenium-webdriver/firefox');
const fs = require('fs');

(async function() {
  const HEADLESS = false;
  const options = new firefox.Options();
  if (HEADLESS) options.headless();
  const driver = await new Builder()
    .forBrowser('firefox')
    .setFirefoxOptions(options)
    .build();
  try {
    await driver.get('https://www.smiles.com.br');
    console.log('Página carregada:', await driver.getTitle());
    const cookieButton = await driver.wait(until.elementLocated(By.id("onetrust-accept-btn-handler")), 20000);
    await driver.wait(until.elementIsVisible(cookieButton), 30000);
    await driver.sleep(10000);
    await cookieButton.click();
    console.log('Cookies aceitos com sucesso.');

    const label = await driver.wait(until.elementLocated(By.css('label.smls-checkbox-container')), 10000);
    await driver.wait(until.elementIsVisible(label), 10000);
    await driver.executeScript("arguments[0].click();", label);
    console.log("Hotéis desmarcados");

    const tipoDeVooBtn = await driver.wait(until.elementLocated(By.id('drop_fligthType')), 10000);
    await driver.wait(until.elementIsVisible(tipoDeVooBtn), 5000);
    await tipoDeVooBtn.click();
    const idaBtn = await driver.wait(until.elementLocated(By.id('opt_oneWay')), 10000);
    await idaBtn.click();
    console.log("Tipo de voo 'Somente ida' selecionado.");

    const origem = await driver.wait(until.elementLocated(By.id('inp_flightOrigin_1')), 10000);
    await origem.click();
    await origem.clear();
    await origem.sendKeys('GRU');
    await driver.sleep(3000);
    await driver.actions().sendKeys(Key.TAB).perform();
    await driver.actions().sendKeys(Key.ENTER).perform();
    console.log("Origem 'GRU' selecionada.");

    const destino = await driver.wait(until.elementLocated(By.id('inp_flightDestination_1')), 10000);
    await destino.click();
    await destino.clear();
    await destino.sendKeys('MIA');
    await driver.sleep(3000);
    await driver.actions().sendKeys(Key.TAB).perform();
    await driver.actions().sendKeys(Key.ENTER).perform();
    console.log("Destino 'MIA' selecionado.");

    const dataInput = await driver.wait(until.elementLocated(By.id('startDateId')), 10000);
    await driver.executeScript("arguments[0].click();", dataInput);
    console.log("Campo de data aberto.");

    await driver.wait(until.elementLocated(By.css('.DayPicker')), 15000);
    const diaAtualBtn = await driver.wait(until.elementLocated(By.css('.CalendarDay__today')), 10000);
    await driver.executeScript("arguments[0].click();", diaAtualBtn);
    console.log("Data atual selecionada com sucesso.");

    const confirmaCalendario = await driver.wait(until.elementLocated(By.id('btn_confirmCalendar')), 10000);
    await confirmaCalendario.click();
    console.log("Calendário finalizado.");
    
    await driver.sleep(2000);
    const btnBuscar = await driver.wait(until.elementLocated(By.id('btn_search')), 10000);
    await btnBuscar.click();
    await driver.sleep(2000);
    const viagemHojeBtn = await driver.wait(until.elementLocated(By.id('btn_sameDayInternational')), 10000);
    await viagemHojeBtn.click();
    console.log("Busca iniciada...");

    await driver.wait(until.elementLocated(By.css('.select-flight-list')), 60000);
    console.log("Página de resultados carregada.");

    async function rasparVoos(diaLabel) {
        const diaAtual = diaLabel;
        const seletorBotaoMais = '#SelectFlightList-ida-more';
        const resultados = [];
        try {
            await driver.wait(until.elementLocated(By.css('.select-flight-list')), 20000);
            await driver.sleep(3000);
        } catch {
            console.log(`Página de resultados não carregou para ${diaLabel}.`);
            fs.writeFileSync(`voos_${diaLabel.replace(/\s/g, '_')}.json`, JSON.stringify(resultados, null, 2));
            return;
        }

        while (true) {
            try {
                const botaoMais = await driver.findElement(By.css(seletorBotaoMais));
                await driver.executeScript("arguments[0].scrollIntoView({block:'center'});", botaoMais);
                await driver.sleep(500);
                await driver.executeScript("arguments[0].click();", botaoMais);
                await driver.sleep(1500);
            } catch {
                break;
            }
        }

        let cards = [];
        try {
            await driver.wait(until.elementsLocated(By.css('.select-flight-list-accordion-item')), 15000);
            cards = await driver.findElements(By.css('.select-flight-list-accordion-item'));
        } catch {
            console.log(`Nenhum voo encontrado para ${diaLabel}. Salvando arquivo vazio.`);
            fs.writeFileSync(`voos_${diaLabel.replace(/\s/g, '_')}.json`, JSON.stringify(resultados, null, 2));
            await driver.sleep(2500);
            const botaoGol = await driver.findElement(By.id("SelectFlightHeader-ida-button-gol"));
            await driver.executeScript("arguments[0].scrollIntoView({block:'center'});", botaoGol);
            await driver.sleep(500);
            await driver.executeScript("arguments[0].click();", botaoGol);

            console.log("Aba GOL reativada com sucesso.");
            await driver.sleep(2500);
            return;
        }

        console.log(`Encontrados ${cards.length} cards de voo (principais). Coletando dados...`);

        for (const card of cards) {
            try {
            await driver.executeScript("arguments[0].scrollIntoView({block:'center'});", card);
            await driver.sleep(200);

            let companhia = '';
            let classe = '';

            const compDesktop = await card.findElement(By.css('.company-and-seat.show-desktop-and-tablet .company'));
            companhia = await compDesktop.getText();

            const classeDesktop = await card.findElement(By.css('.company-and-seat.show-desktop-and-tablet .seat'));
            classe = await classeDesktop.getText();

            const horarios = await card.findElements(By.css('.iata-code strong'));
            const saida = horarios.length > 0 ? await horarios[0].getText() : '';
            const chegada = horarios.length > 1 ? await horarios[1].getText() : '';

            const duracaoElem = await card.findElement(By.css('.scale-duration__time'));
            const duracao = await duracaoElem.getText();

            const precoElem = await card.findElement(By.css('.price p.miles'));
            const valor = await precoElem.getText();

            resultados.push({
                dia: diaAtual,
                companhia,
                classe,
                saida,
                chegada,
                duracao,
                valor,
                tipo: "principal"
            });

            } catch (e) {
                console.log("Erro ao extrair card (principal):", e.message);
            }
        }
        fs.writeFileSync(`voos_${diaLabel.replace(/\s/g, '_')}.json`, JSON.stringify(resultados, null, 2));
        console.log(`${resultados.length} voos principais salvos para o dia ${diaLabel}`);

        console.log("Procurando botão 'Outras companhias'...");

        try {
            const botaoOutras = await driver.findElement(By.id("SelectFlightHeader-ida-button-congener"));
            await driver.executeScript("arguments[0].scrollIntoView({block:'center'});", botaoOutras);
            await driver.sleep(2000);
            await driver.executeScript("arguments[0].click();", botaoOutras);
            console.log("Botão 'Outras companhias' clicado. Carregando resultados...");
            await driver.sleep(3000);
            await driver.wait(until.elementLocated(By.css('.select-flight-list')), 10000);
            const seletorBotaoMaisOutras = "#SelectFlightList-ida-more";
            while (true) {
                try {
                    const botaoMaisOutras = await driver.findElement(By.css(seletorBotaoMaisOutras));
                    await driver.executeScript("arguments[0].scrollIntoView({block:'center'});", botaoMaisOutras);
                    await driver.sleep(600);
                    await driver.executeScript("arguments[0].click();", botaoMaisOutras);
                    await driver.sleep(1000);
                } catch {
                    break;
                }
            }
            console.log("Coletando voos das OUTRAS companhias...");
            const cardsOutras = await driver.findElements(By.css('.select-flight-list-accordion-item'));
            for (const card of cardsOutras) {
                try {
                    await driver.executeScript("arguments[0].scrollIntoView({block:'center'});", card);
                    await driver.sleep(200);

                    let companhia = '';
                    let classe = '';

                    const compDesktop = await card.findElement(By.css('.company-and-seat.show-desktop-and-tablet .company'));
                    companhia = await compDesktop.getText();

                    const classeDesktop = await card.findElement(By.css('.company-and-seat.show-desktop-and-tablet .seat'));
                    classe = await classeDesktop.getText();

                    const horarios = await card.findElements(By.css('.iata-code strong'));
                    const saida = horarios.length > 0 ? await horarios[0].getText() : '';
                    const chegada = horarios.length > 1 ? await horarios[1].getText() : '';

                    const duracaoElem = await card.findElement(By.css('.scale-duration__time'));
                    const duracao = await duracaoElem.getText();

                    const precoElem = await card.findElement(By.css('.price p.miles'));
                    const valor = await precoElem.getText();

                    resultados.push({
                    dia: diaAtual,
                    companhia,
                    classe,
                    saida,
                    chegada,
                    duracao,
                    valor,
                    tipo: "outras_companhias"
                    });

                } catch (e) {
                    console.log("Erro ao extrair card (outras companhias):", e.message);
                }
            }

            fs.writeFileSync(`voos_${diaLabel.replace(/\s/g, '_')}.json`, JSON.stringify(resultados, null, 2));
            console.log(`Voos das OUTRAS companhias adicionados ao arquivo de ${diaLabel}`);

        } catch (e) {
            console.log("Nenhum botão 'Outras companhias' encontrado para este dia.");
        }

        console.log(`Finalizado dia ${diaLabel}: total de ${resultados.length} voos.`);

        try {
            console.log("Forçando retorno para a GOL...");

            const botaoGol = await driver.findElement(By.id("SelectFlightHeader-ida-button-gol"));
            await driver.executeScript("arguments[0].scrollIntoView({block:'center'});", botaoGol);
            await driver.sleep(1000);
            await driver.executeScript("arguments[0].click();", botaoGol);

            console.log("Aba GOL reativada com sucesso.");
            await driver.sleep(2000);
        } catch (e) {
            console.log("Falhou ao retornar para GOL (mas continuando mesmo assim):", e.message);
        }
    }

    try {
      await rasparVoos('hoje');
    } catch (e) {
        console.log("Nenhum voo encontrado para o dia de hoje:", e.message);
    }

    for (let i = 0; i < 18; i++) {
      console.log(`\nIndo para o dia +${i + 1}`);
      try {
        const dias = await driver.wait(until.elementsLocated(By.css('.calendar-item')), 20000);
        let indiceAtual = -1;
        for (let j = 0; j <= dias.length; j++) {
          const cls = await dias[j].getAttribute('class');
          if (cls.includes('selected')) {
            indiceAtual = j;
            break;
          }
        }
        if (indiceAtual == -1) {
          console.log("Nenhum dia atual selecionado. Pulando...");
          continue;
        }
        while (true) {
            const diasVisiveis = await driver.findElements(By.css('.calendar-item'));
            
            if (diasVisiveis.length > indiceAtual + 1) {
                break;
            }

            console.log("Próximo dia fora da tela. Clicando na seta...");
            const setaDireita = await driver.findElement(By.css('.carousel-arrow-right'));
            await driver.executeScript("arguments[0].click();", setaDireita);
            await driver.sleep(2000);
        }

        const novosDias = await driver.findElements(By.css('.calendar-item'));
        if (indiceAtual + 1 >= novosDias.length) {
          console.log("Ainda não há próximo dia visível. Pulando...");
          continue;
        }
        const proximoDia = novosDias[indiceAtual + 1];
        const diaLabel = await proximoDia.findElement(By.css('.day')).getText();
        await driver.executeScript("arguments[0].scrollIntoView({block:'center'});", proximoDia);
        await driver.executeScript("arguments[0].click();", proximoDia);
        console.log(`Clicando em ${diaLabel}...`);
        await driver.wait(until.stalenessOf(proximoDia), 10000).catch(() => {});
        await driver.wait(until.elementLocated(By.css('.select-flight-list')), 30000);
        await driver.sleep(2000);
        await rasparVoos(diaLabel);
      } catch (err) {
        console.log(`Erro ao processar o dia +${i + 1}: ${err.message}`);
      }
    }
        console.log("\nFinalizado — processo concluído!");
    } catch (e) {
        console.error("Erro geral:", e);
    } finally {
        await driver.sleep(1000);
        await driver.quit();
    }
})();
