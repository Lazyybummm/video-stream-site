import axios from "axios";

async function getlanding() {
    const config = {
        timeout: 10000,
        headers: { Authorization: `Bearer ${process.env.TOKEN}` }
    };

    try {
        const [
            trendingTvResponse,
            topRatedTvResponse,
            popularTvResponse,
            trendingMovieResponse,
            topRatedMovieResponse,
            popularMovieResponse
        ] = await Promise.all([
            axios.get("https://api.themoviedb.org/3/trending/tv/day?language=en-US", config),
            axios.get("https://api.themoviedb.org/3/tv/top_rated?language=en-US&page=1", config),
            axios.get("https://api.themoviedb.org/3/tv/popular?language=en-US&page=1", config),
            axios.get("https://api.themoviedb.org/3/trending/movie/day?language=en-US", config),
            axios.get("https://api.themoviedb.org/3/movie/top_rated?language=en-US&page=1", config),
            axios.get("https://api.themoviedb.org/3/movie/popular?language=en-US&page=1", config)
        ]);

        return {
            trendingTv: trendingTvResponse.data.results || [],
            topRatedTv: topRatedTvResponse.data.results || [],
            popularTv: popularTvResponse.data.results || [],
            trendingMovie: trendingMovieResponse.data.results || [],
            topRatedMovie: topRatedMovieResponse.data.results || [],
            popularMovie: popularMovieResponse.data.results || []
        };
    } catch (error) {
        console.error("TMDB landing fetch failed:", error.message);
        throw error;
    }
}

export default getlanding;
