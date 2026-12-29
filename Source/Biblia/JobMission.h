#pragma once

struct FJobMission
{
    static constexpr int Count = 42;
    int Step = 0;
    bool Film = false;

    static constexpr int Station(int ChapterIndex) { return ChapterIndex % 5; }

    int Shot(int Verse, bool Divine) const
    {
        if (Step == 37 && Verse>=4 && Verse<=15)
            return Verse < 8 ? 1 : Verse < 12 ? 2 : 3;
        if (Step == 38 && Verse<=4) return 4;
        if (Step == 40 && Verse%5) return 2;
        return Divine ? 0 : 5;
    }

    bool Advance(bool InRange)
    {
        if (Step >= Count || (!Film && !InRange)) return false;
        if (Film) ++Step;
        Film = !Film;
        return true;
    }
};
