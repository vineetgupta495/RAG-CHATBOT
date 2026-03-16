import { NextResponse } from "next/server";
import { db } from "@/lib/mongo";




export async function GET() {
  return Response.json({
    status: "ok"
  });
}


