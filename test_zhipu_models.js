const axios = require('axios');

async function listModels() {
    try {
        const response = await axios.get(
            'https://open.bigmodel.cn/api/paas/v4/models',
            {
                headers: {
                    'Authorization': 'Bearer a7583d91919549d29e9f89f23d7dcd77.mrXo3CE3ldqWtz3P'
                }
            }
        );
        console.log("DOMESTIC SUCCESS Models:");
        response.data.data.forEach(m => console.log(" - " + m.id));
    } catch (error) {
        console.error("DOMESTIC ERROR:", error.response?.data || error.message);
    }
}

listModels();
