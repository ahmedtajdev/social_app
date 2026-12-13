import mongoose from "mongoose";
import { DB_URI } from "../config";
import { Application } from "express";
import { realtimeGateway } from "../modules/realtime";

// DB CONNECTION
export const bootstrapDB = async (app: Application, port: number) => {
  try {
    await mongoose.connect(DB_URI);
    console.log(`DB connected successfully`);
    const httpServer = app.listen(port, () =>
      console.log(`App is running on port ${port}`),
    );
    realtimeGateway.initializeIo(httpServer);
  } catch (error) {
    console.log(error);

    console.log(`Fail to connect on DB`);
  }
};
