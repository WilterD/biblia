#include "../Source/Biblia/JobMission.h"
#include <cassert>
#include <string_view>
#include <string>
#define TEXT(x) x
struct Chapter { std::string_view ref, title; int first, size; };
struct Cue { float start,end; int verse; std::string_view speaker, words; };
constexpr Chapter story[] = {
#include "../Source/Biblia/Lines.inl"
};
constexpr Cue cues[] = {
#include "../Source/Biblia/Cues.inl"
};
static_assert(std::size(story)==FJobMission::Count);
int main()
{
    FJobMission m;
    int total=0;
    for(const auto& chapter: story)
    {
        assert(!m.Advance(false));
        assert(chapter.ref.find("Job "+std::to_string(m.Step+1)+":")==0);
        assert(m.Advance(true) && m.Film);
        assert(chapter.first==total && chapter.size>0);
        float time=0;
        for(int j=0;j<chapter.size;j++)
        {
            const auto& cue=cues[total++];
            assert(cue.start>=time && cue.end>cue.start && !cue.words.empty());
            time=cue.end;
            int shot=m.Shot(cue.verse,cue.speaker=="Dios");
            assert(shot>=0 && shot<6);
        }
        assert(m.Advance(false) && !m.Film);
    }
    assert(total==int(std::size(cues)) && !m.Advance(true));
}
