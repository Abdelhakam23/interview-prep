import { handle } from "../_lib/page.js";

export const onRequestGet = (context) => handle(context, "q");
export const onRequestHead = (context) => handle(context, "q");
