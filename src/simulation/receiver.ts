import express from "express";

const app = express();

app.use(express.json());

app.post("/webhooks", (req, res) => {
    console.log("Webhook received:", req.body);

    res.status(200).json({
        success: true,
        message: "Webhook processed successfully"
    });
});

app.listen(4000, "127.0.0.1", () => {
    console.log("Mock receiver running on port 4000");
});