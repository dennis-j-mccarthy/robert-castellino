/** The free PDF people get for joining Robert's list. Plain module: used by the client form, the page and the email. */
export const FREE_BOOK = {
  title: "Thirteen of My Favorite Photographs",
  subtitle: "and the powerful stories behind them",
  pdf: "/free-book/thirteen-favorite-photographs.pdf",
  cover: "/free-book/cover.jpg",
  /** Where the signup form sends people. */
  thankYou: "/free-book/thank-you",
  /** Photo of Robert used on the free-book pages. */
  portrait: "/free-book/robert.jpg",
  /** The PDF's pages as images, for reading in the browser. */
  pages: Array.from({ length: 33 }, (_, i) => `/free-book/pages/p-${String(i + 1).padStart(2, "0")}.jpg`),
};

/** Signup sources whose form promises the book, so new subscribers from them are emailed the link. */
export const FREE_BOOK_SOURCES = ["popup", "free-book"];
