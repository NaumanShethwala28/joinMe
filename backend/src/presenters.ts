import { ObjectId } from "mongodb";
import { activities, joinRequests, users } from "./database.js";
import { RequestStatus, type ActivityDocument, type JoinRequestDocument, type UserDocument } from "./domain.js";

export function profile(user: UserDocument) {
  const { _id, passwordHash: _passwordHash, email: _email, ...fields } = user;
  return { id: _id.toHexString(), ...fields };
}

export async function activityViews(
  documents: ActivityDocument[],
  options: { requests?: boolean; joinRequestStatuses?: Map<string, string> } = {},
) {
  if (!documents.length) return [];
  const activityIds = documents.map((activity) => activity._id);
  const hostIds = [...new Map(documents.map((activity) => [activity.hostId.toHexString(), activity.hostId])).values()];
  const [hosts, acceptedRequests] = await Promise.all([
    users.find({ _id: { $in: hostIds } }).toArray(),
    options.requests ? joinRequests.find({ activityId: { $in: activityIds }, status: RequestStatus.ACCEPTED }).toArray() : Promise.resolve([] as JoinRequestDocument[]),
  ]);
  const hostById = new Map(hosts.map((host) => [host._id.toHexString(), profile(host)]));
  const requestsByActivity = new Map<string, { id: string; userId: string; status: string }[]>();
  for (const joinRequest of acceptedRequests) {
    const activityId = joinRequest.activityId.toHexString();
    const activityRequests = requestsByActivity.get(activityId) || [];
    activityRequests.push({ id: joinRequest._id.toHexString(), userId: joinRequest.userId.toHexString(), status: joinRequest.status });
    requestsByActivity.set(activityId, activityRequests);
  }
  return documents.map((activity) => {
    const { _id, hostId, ...fields } = activity;
    const id = _id.toHexString();
    return {
      ...fields,
      id,
      host: hostById.get(hostId.toHexString()) || null,
      ...(options.requests ? { requests: requestsByActivity.get(id) || [] } : {}),
      ...(options.joinRequestStatuses?.has(id) ? { joinRequestStatus: options.joinRequestStatuses.get(id) } : {}),
    };
  });
}

export async function findActivity(id: ObjectId) {
  return activities.findOne({ _id: id });
}
