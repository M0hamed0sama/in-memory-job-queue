import { IncomingMessage, ServerResponse } from "node:http";
import type { Request, Response, R, Handler } from "../types.js";
//
export class Router {
  #routes: R[] = [];
  constructor() {
    this.#routes = [];
  }
  matchRoute(routePath: string, requestPath: string) {
    const routeParts: string[] = routePath.split("/").filter(Boolean);
    const requestParts: string[] = requestPath.split("/").filter(Boolean);

    if (routeParts.length !== requestParts.length) {
      return null;
    }

    const params: Record<string, any> = {};

    for (let i = 0; i < routeParts.length; i++) {
      const routePart = routeParts[i];
      const requestPart = requestParts[i];

      if (routePart === undefined || requestPart === undefined) {
        return null;
      }

      if (routePart.startsWith(":")) {
        params[routePart.slice(1)] = requestParts[i];
      } else if (routeParts[i] !== requestParts[i]) {
        return null;
      }
    }

    return params;
  }
  register(method: string, path: string, handler: Handler) {
    const pathname = new URL(path, "http://localhost").pathname;
    this.#routes.push({
      method: method,
      path: pathname,
      handler: handler,
    });
  }
  get(path: string, handler: Handler) {
    this.register("GET", path, handler);
  }
  post(path: string, handler: Handler) {
    this.register("POST", path, handler);
  }
  delete(path: string, handler: Handler) {
    this.register("DELETE", path, handler);
  }
  patch(path: string, handler: Handler) {
    this.register("PATCH", path, handler);
  }
  async handle(req: Request, res: ServerResponse) {
    if (!req.url) {
      res.statusCode = 400;
      return res.end("Missing request URL ");
    }
    const path = new URL(req.url, "http://localhost").pathname;
    for (const route of this.#routes) {
      if (route.method !== req.method) continue;
      const params = this.matchRoute(route.path, path);

      if (params !== null) {
        const chunks: Buffer[] = [];
        for await (const chunk of req) {
          chunks.push(chunk);
        }
        const body = Buffer.concat(chunks).toString("utf8");

        req.params = params;
        req.body = body ? JSON.parse(body) : {};
        res.setHeader("Content-type", "application/json");
        
        return route.handler(req, res);
      }
    }
    const data = { Error: "Not found" };
    res.statusCode = 404;
    res.setHeader("Content-type", "application/json");

    return res.end(JSON.stringify(data));
  }
}
