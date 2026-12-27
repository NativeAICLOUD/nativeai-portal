import mongoose from 'mongoose';

let connecting: Promise<unknown> | null = null;

/** Opens the shared connection. Concurrent callers on a cold start wait for the same attempt. */
async function connect() {
    if (mongoose.connection.readyState === 1) {
        return;
    }
    connecting ??= mongoose.connect(process.env.MONGO_URL!).finally(() => {
        connecting = null;
    });
    await connecting;
}

async function disconnect() {
    if (process.env.NODE_ENV === 'production') {
        await mongoose.disconnect();
    }
}
const db = { connect, disconnect };
export default db;
