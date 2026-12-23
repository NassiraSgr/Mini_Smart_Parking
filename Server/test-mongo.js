
const {
    connecterMongoDB,
    fermerMongoDB
} = require("./mongo");

async function tester() {
    try {
        await connecterMongoDB();
        console.log("Test MongoDB termine avec succes !");
    } catch (error) {
        console.error("Echec du test :", error.message);
        process.exitCode = 1;
    } finally {
        await fermerMongoDB();
    }
}

tester();
