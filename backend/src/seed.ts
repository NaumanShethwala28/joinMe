import "dotenv/config";
import bcrypt from "bcryptjs";
import { activities, closeDatabase, connectDatabase, users } from "./database.js";
import type { ActivityCategory } from "./domain.js";

async function seed() {
  await connectDatabase();
  const passwordHash = await bcrypt.hash("Together123!", 12);
  const people = [
    { email: "maya@example.com", name: "Maya Chen", gender: "FEMALE" as const, genderPreference: "ANY" as const, city: "Brooklyn", age: 27, interests: ["Coffee", "Film", "Art"] },
    { email: "leo@example.com", name: "Leo Williams", gender: "MALE" as const, genderPreference: "ANY" as const, city: "Brooklyn", age: 29, interests: ["Food", "Live music", "Travel"] },
    { email: "sophie@example.com", name: "Sophie Martin", gender: "FEMALE" as const, genderPreference: "FEMALE" as const, city: "Brooklyn", age: 26, interests: ["Food", "Design", "Running"] },
  ];

  for (const person of people) {
    await users.updateOne(
      { email: person.email },
      {
        $setOnInsert: {
          ...person,
          passwordHash,
          verified: true,
          bio: "Always up for a little adventure and good conversation.",
          createdAt: new Date(),
        },
      },
      { upsert: true },
    );
    const user = await users.findOne({ email: person.email });
    if (!user) throw new Error(`Could not create seed user ${person.email}`);
    if (await activities.findOne({ hostId: user._id })) continue;

    const title = person.name === "Maya Chen"
      ? "A little pasta, a lot of conversation"
      : person.name === "Leo Williams" ? "Sunset walk & street food" : "Sunday at the Brooklyn Flea";
    const placeName = person.name === "Maya Chen"
      ? "Lilia"
      : person.name === "Leo Williams" ? "Brooklyn Bridge Park" : "Brooklyn Flea Market";
    const address = person.name === "Maya Chen"
      ? "567 Union Ave, Brooklyn, NY"
      : person.name === "Leo Williams" ? "334 Furman St, Brooklyn, NY" : "80 Pearl St, Brooklyn, NY";
    const category: ActivityCategory = person.name === "Maya Chen"
      ? "FOOD"
      : person.name === "Leo Williams" ? "OUTDOORS" : "SHOPPING";
    await activities.insertOne({
      title,
      category,
      placeName,
      address,
      city: "Brooklyn",
      startsAt: new Date(Date.now() + (person.name === "Maya Chen" ? 2 : 3) * 24 * 60 * 60 * 1000),
      budgetMin: 20,
      budgetMax: 60,
      companionsNeeded: 1,
      genderPreference: "ANY",
      description: "Looking for someone easygoing to share a lovely local experience. Good vibes, no pressure — let's make an ordinary day a little more memorable.",
      imageUrl: person.name === "Maya Chen"
        ? "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=85"
        : person.name === "Leo Williams"
          ? "https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1200&q=85"
          : "https://images.unsplash.com/photo-1481437156560-320f1351f301?auto=format&fit=crop&w=1200&q=85",
      hostId: user._id,
      createdAt: new Date(),
    });
  }
}

seed()
  .catch((error: unknown) => {
    console.error("Could not seed MongoDB:", error);
    process.exitCode = 1;
  })
  .finally(closeDatabase);
