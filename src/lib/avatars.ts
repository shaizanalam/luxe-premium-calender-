export interface AvatarChoice {
  id: string;
  label: string;
  src: string;
}

export const AVATAR_CHOICES: AvatarChoice[] = [
  { id: "male", label: "Classic Male", src: "/avatars/male.png" },
  { id: "female", label: "Classic Female", src: "/avatars/female.png" },
  { id: "peep-6", label: "Portrait 1", src: "/avatars/peep-6.png" },
  { id: "peep-7", label: "Portrait 2", src: "/avatars/peep-7.png" },
  { id: "peep-37", label: "Portrait 3", src: "/avatars/peep-37.png" },
  { id: "peep-41", label: "Portrait 4", src: "/avatars/peep-41.png" },
  { id: "peep-47", label: "Portrait 5", src: "/avatars/peep-47.png" },
  { id: "peep-59", label: "Portrait 6", src: "/avatars/peep-59.png" },
  { id: "peep-76", label: "Portrait 7", src: "/avatars/peep-76.png" },
  { id: "peep-82", label: "Portrait 8", src: "/avatars/peep-82.png" },
  { id: "peep-85", label: "Portrait 9", src: "/avatars/peep-85.png" },
  { id: "peep-96", label: "Portrait 10", src: "/avatars/peep-96.png" },
  { id: "peep-101", label: "Portrait 11", src: "/avatars/peep-101.png" },
];

export const AVATAR_PATHS = new Set(AVATAR_CHOICES.map((a) => a.src));
