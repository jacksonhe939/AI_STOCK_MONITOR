import yahooFinance from 'yahoo-finance2';

async function test() {
    try {
        const res = await yahooFinance.search('NVDA', { newsCount: 5 });
        console.log("Quotes:", res.quotes.length);
        console.log("News:", res.news.length);
        console.log(JSON.stringify(res.news, null, 2));
    } catch (e) {
        console.error(e);
    }
}

test();
