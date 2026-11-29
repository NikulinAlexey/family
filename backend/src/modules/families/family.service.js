import { randomBytes } from "node:crypto";
import { Family } from "./family.model.js";
import { User } from "../users/user.model.js";
import { forbidden } from "../../utils/AppError.js";

function generateInviteCode() {
  return randomBytes(5).toString("hex").toUpperCase();
}

export async function createFamily({ name, ownerId }, session) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const [family] = await Family.create(
        [
          {
            name: name.trim(),
            owner_id: ownerId,
            members: [{ user_id: ownerId, role: "owner", joined_at: new Date() }],
            invite_code: generateInviteCode(),
          },
        ],
        { session },
      );
      return family;
    } catch (error) {
      if (error?.code !== 11000 || attempt === 4) throw error;
    }
  }
  throw new Error("Не удалось создать код приглашения");
}

export function listFamilies(userId) {
  return Family.find({ "members.user_id": userId }).sort({ createdAt: 1 });
}

export async function listMembers(family) {
  const userIds = family.members.map(member => member.user_id);
  const users = await User.find({ _id: { $in: userIds } });
  const usersById = new Map(users.map(user => [user._id.toString(), user]));

  return family.members.map(member => {
    const user = usersById.get(member.user_id.toString());
    return {
      user_id: member.user_id.toString(),
      role: member.role,
      joined_at: member.joined_at,
      name: user?.name ?? null,
      email: user?.email ?? null,
    };
  });
}

export async function renameFamily(family, role, name) {
  if (role !== "owner") throw forbidden("Операция доступна только владельцу семьи", "OWNER_ONLY");
  family.name = name;
  await family.save();
  return family.toPublicJSON();
}
