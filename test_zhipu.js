const axios = require('axios');

async function testZhipu() {
    const models = ['glm-3-turbo', 'chatglm_turbo', 'glm-4-flash'];
    for (const m of models) {
        try {
            const response = await axios.post(
                'https://open.bigmodel.cn/api/paas/v4/chat/completions',
                {
                    model: m,
                    messages: [{ role: 'user', content: 'Say hello' }],
                    max_tokens: 50
                },
                {
                    headers: {
                        'Authorization': 'Bearer a7583d91919549d29e9f89f23d7dcd77.mrXo3CE3ldqWtz3P',
                        'Content-Type': 'application/json'
                    }
                }
            );
            console.log(m + " SUCCESS");
            return;
        } catch (error) {
            console.error(m + " ERROR: " + (error.response?.data?.error?.message || error.message));
        }
    }
}

testZhipu();
