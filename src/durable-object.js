/**
 * Durable Object to store code review history
 */
export class ReviewStore {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.storage = state.storage;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "POST" && path === "/save") {
      return this.saveReview(request);
    } else if (request.method === "GET" && path === "/history") {
      return this.getHistory(request);
    } else if (request.method === "GET" && path === "/review") {
      const reviewId = url.searchParams.get("id");
      return this.getReview(reviewId);
    } else {
      return new Response("Not found", { status: 404 });
    }
  }

  async saveReview(request) {
    try {
      const review = await request.json();
      const reviewId = review.id || `review-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      
      review.id = reviewId;
      review.timestamp = new Date().toISOString();
      
      await this.storage.put(reviewId, review);
      
      // Also maintain a list of all review IDs
      const reviewList = await this.storage.get("review-list") || [];
      reviewList.push(reviewId);
      await this.storage.put("review-list", reviewList);
      
      return new Response(JSON.stringify({ success: true, id: reviewId }), {
        headers: { "Content-Type": "application/json" },
      });
    } catch (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }
  }

  async getHistory(request) {
    try {
      const limit = parseInt(new URL(request.url).searchParams.get("limit") || "10");
      const reviewList = await this.storage.get("review-list") || [];
      const recentIds = reviewList.slice(-limit).reverse();
      
      const reviews = await Promise.all(
        recentIds.map(id => this.storage.get(id))
      );
      
      const validReviews = reviews.filter(r => r !== null);
      
      return new Response(JSON.stringify({ reviews: validReviews }), {
        headers: { "Content-Type": "application/json" },
      });
    } catch (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }
  }

  async getReview(reviewId) {
    try {
      if (!reviewId) {
        return new Response(JSON.stringify({ error: "Review ID required" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      
      const review = await this.storage.get(reviewId);
      
      if (!review) {
        return new Response(JSON.stringify({ error: "Review not found" }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        });
      }
      
      return new Response(JSON.stringify(review), {
        headers: { "Content-Type": "application/json" },
      });
    } catch (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }
  }
}

