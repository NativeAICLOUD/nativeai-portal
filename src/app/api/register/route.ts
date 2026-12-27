import db from "@/lib/db";
import bcrypt from 'bcrypt'
import User from '@/models/User'
import { NextRequest } from "next/server";
import { guardSubmission, limitByIp } from "@/lib/spam/guard";

export async function POST(req: NextRequest) {
    try {
        const flooded = await limitByIp(req, 'register')
        if (flooded) return flooded

        const { username, email, password: pass } = await req.json()
        // plain strings only — an object here would reach the database as a query operator
        if (![username, email, pass].every((value) => typeof value === 'string' && value.length > 0 && value.length <= 254)) {
            return new Response(JSON.stringify("All fields are required"), { status: 400 })
        }

        const guard = await guardSubmission(req, { form: 'register', email })
        if (guard.action === 'deny') return guard.response

        await db.connect()

        const isExisting = await User.findOne({ email })

        if (isExisting) {
            throw new Error("User already exists")
        }

        const hashedPassword = await bcrypt.hash(pass, 10)

        const newUser = await User.create({ username, email, password: hashedPassword })

        const { password, ...user } = newUser._doc

        return new Response(JSON.stringify(user), { status: 201 })
    } catch (error: any) {
        return new Response(JSON.stringify(error.message), { status: 500 })
    }
}