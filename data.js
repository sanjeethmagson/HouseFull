// All sample content. Edit this file to add movies, theatres and prices.
const MOVIES = [
  { id: "m1", title: "Monsoon Signal", language: "Hindi", genre: "Thriller", mins: 132, color: "#244b6b" },
  { id: "m2", title: "The Paper Kite", language: "English", genre: "Drama", mins: 118, color: "#7a3f2b" },
  { id: "m3", title: "Robot Next Door", language: "English", genre: "Comedy", mins: 104, color: "#2f6247" },
  { id: "m4", title: "Nila's Journey", language: "Tamil", genre: "Adventure", mins: 141, color: "#5a3a72" }
];
const THEATRES = ["Lakeview Cinema", "Central Screens"];
const TIMES = ["10:00", "14:00", "18:30", "21:45"];
const ROWS = "ABCDEFGH".split("");
const PLAN = "SSS_SSSSSS_SSS";   // S = seat, _ = aisle
const price = row => (row >= "G" ? 300 : row >= "D" ? 220 : 160);   // rupees
