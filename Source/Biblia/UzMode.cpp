#include "UzMode.h"
#include "Animation/AnimSequence.h"
#include "Animation/SkeletalMeshActor.h"
#include "Camera/CameraTypes.h"
#include "Components/AudioComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/Canvas.h"
#include "Engine/DirectionalLight.h"
#include "Engine/ExponentialHeightFog.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/PlayerStart.h"
#include "Sound/SoundWave.h"
#include "Modules/ModuleManager.h"

IMPLEMENT_PRIMARY_GAME_MODULE(FDefaultGameModuleImpl, Biblia, "Biblia");

namespace Uz
{
struct FLine { const TCHAR *Ref, *Title; int32 Start, Size; };
struct FCue { float Start, End; int32 Verse; const TCHAR *Speaker, *Words; };
static const FLine Lines[] = {
#include "Lines.inl"
};
static const FCue Cues[] = {
#include "Cues.inl"
};
constexpr int32 Count = UE_ARRAY_COUNT(Lines);

static_assert(Count == FJobMission::Count, "Add a shot for each new line");
static FVector Point(int32 Step) { return FVector(400*FJobMission::Station(Step),0,96); }

static UAnimSequence* FindClip(const TCHAR* AssetBase, const TCHAR* ClipName)
{
    const FString Candidates[] = {
        FString::Printf(TEXT("/Game/Job/%s_Anim_%s.%s_Anim_%s"), AssetBase, ClipName, AssetBase, ClipName),
        FString::Printf(TEXT("/Game/Job/%s_%s_Rig_%s.%s_%s_Rig_%s"), AssetBase, AssetBase, ClipName, AssetBase, AssetBase, ClipName),
        FString::Printf(TEXT("/Game/Job/%s_%s.%s_%s"), AssetBase, ClipName, AssetBase, ClipName),
    };
    for(const FString& Path : Candidates)
    {
        if(auto* Seq = LoadObject<UAnimSequence>(nullptr, *Path))
        {
            return Seq;
        }
    }
    return nullptr;
}

static AStaticMeshActor* Place(UWorld* World, const TCHAR* Path, FVector At,
                               FVector Size, bool Floor=false)
{
    auto* Actor = World->SpawnActor<AStaticMeshActor>(At,FRotator::ZeroRotator);
    auto* Shape = Actor->GetStaticMeshComponent();
    Shape->SetMobility(EComponentMobility::Movable);
    Shape->SetStaticMesh(LoadObject<UStaticMesh>(nullptr,Path));
    Shape->SetCollisionEnabled(Floor ? ECollisionEnabled::QueryAndPhysics : ECollisionEnabled::NoCollision);
    Actor->SetActorScale3D(Size);
    return Actor;
}

static ASkeletalMeshActor* PlaceRigged(UWorld* World, const TCHAR* MeshPath, const TCHAR* Base,
                                       const TCHAR* ClipName, FVector At, FVector Size)
{
    auto* Actor = World->SpawnActor<ASkeletalMeshActor>(At,FRotator::ZeroRotator);
    auto* Skel = Actor->GetSkeletalMeshComponent();
    Skel->SetMobility(EComponentMobility::Movable);
    Skel->SetSkeletalMeshAsset(LoadObject<USkeletalMesh>(nullptr,MeshPath));
    Skel->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Actor->SetActorScale3D(Size);
    if(auto* Clip = FindClip(Base, ClipName))
    {
        Skel->PlayAnimation(Clip, true);
    }
    return Actor;
}
}

AUzMode::AUzMode()
{
    DefaultPawnClass = AUzWalker::StaticClass();
    HUDClass = AUzHUD::StaticClass();
}

void AUzMode::InitGame(const FString& Map,const FString& Options,FString& Error)
{
    Super::InitGame(Map,Options,Error);
    UWorld* World = GetWorld();
    World->SpawnActor<APlayerStart>(Uz::Point(0),FRotator::ZeroRotator);
    World->SpawnActor<ADirectionalLight>(FVector(0,0,900),FRotator(-48,35,0));
    World->SpawnActor<AExponentialHeightFog>();
    Uz::Place(World,TEXT("/Engine/BasicShapes/Cube.Cube"),{1000,0,-50},{44,26,1},true);
    Uz::PlaceRigged(World,TEXT("/Game/Job/Ibice.Ibice"),TEXT("Ibice"),TEXT("Graze"),{1600,-190,0},FVector(1));
    Uz::PlaceRigged(World,TEXT("/Game/Job/Ibice.Ibice"),TEXT("Ibice"),TEXT("Walk"),{1580,-90,0},FVector(.54));
    for(int32 I=0; I<18; ++I)
    {
        Uz::Place(World,TEXT("/Engine/BasicShapes/Sphere.Sphere"),
                  {200.*I,-950.,0.},{4.,3.,4.+2.*FMath::Sin(I*1.7)});
    }
}

AUzWalker::AUzWalker()
{
    PrimaryActorTick.bCanEverTick = true;
    Body = CreateDefaultSubobject<USkeletalMeshComponent>(TEXT("JobBody"));
    Body->SetupAttachment(RootComponent);
    Body->SetRelativeLocation(FVector(0,0,-88));
    Body->SetRelativeRotation(FRotator(0,-90,0));
    Body->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Voice = CreateDefaultSubobject<UAudioComponent>(TEXT("Dialogue"));
    Voice->SetupAttachment(RootComponent);
    Voice->bAutoActivate = false;
    Voice->bAllowSpatialization = false;
}

void AUzWalker::BeginPlay()
{
    Super::BeginPlay();
    Body->SetSkeletalMeshAsset(LoadObject<USkeletalMesh>(nullptr,TEXT("/Game/Job/Job.Job")));
    IdleAnim = Uz::FindClip(TEXT("Job"), TEXT("Idle"));
    WalkAnim = Uz::FindClip(TEXT("Job"), TEXT("Walk"));
    RunAnim = Uz::FindClip(TEXT("Job"), TEXT("Run"));
    JumpAnim = Uz::FindClip(TEXT("Job"), TEXT("Jump"));
    LamentAnim = Uz::FindClip(TEXT("Job"), TEXT("Lament"));
    ContemplateAnim = Uz::FindClip(TEXT("Job"), TEXT("Contemplate"));
    SpeakAnim = Uz::FindClip(TEXT("Job"), TEXT("Speak"));
    WorshipAnim = Uz::FindClip(TEXT("Job"), TEXT("Worship"));
    SetJobClip(IdleAnim);

    Glory = Uz::PlaceRigged(GetWorld(),TEXT("/Game/Job/Gloria.Gloria"),TEXT("Gloria"),TEXT("Summon"),{700,0,100},FVector(3));
    for (const TCHAR* Name : {TEXT("Elifaz"),TEXT("Bildad"),TEXT("Zofar"),TEXT("Eliu"),TEXT("Esposa"),TEXT("Mensajero")})
    {
        const FString Path = FString::Printf(TEXT("/Game/Job/%s.%s"), Name, Name);
        auto* Person = Uz::PlaceRigged(GetWorld(),*Path,Name,TEXT("Idle"),FVector::ZeroVector,FVector(1));
        Person->SetActorHiddenInGame(true);
        Speakers.Add(FString(Name)==TEXT("Eliu") ? FString(TEXT("Eliú")) : FString(Name),Person);
    }

    // Spawn rigged biblical fauna of Job's estate & whirlwind creation discourse
    struct FFaunaSpec { const TCHAR* Name; const TCHAR* Clip; FVector Pos; float Scale; };
    const FFaunaSpec FaunaSpecs[] = {
        {TEXT("Oveja"), TEXT("Graze"), {650,-580,0}, 1.f},
        {TEXT("Camello"), TEXT("Graze"), {1050,-920,0}, 1.f},
        {TEXT("Buey"), TEXT("Walk"), {980,520,0}, 1.f},
        {TEXT("Asna"), TEXT("Graze"), {1260,410,0}, 1.f},
        {TEXT("Leon"), TEXT("Graze"), {1520,-240,0}, 1.05f},
        {TEXT("Caballo"), TEXT("Graze"), {1480,-180,0}, 1.05f},
        {TEXT("Avestruz"), TEXT("Graze"), {1500,150,0}, 1.f},
        {TEXT("Aguila"), TEXT("Flight"), {1700,0,480}, 1.1f},
        {TEXT("Cuervo"), TEXT("Flight"), {1450,-130,280}, 1.f},
        {TEXT("Behemot"), TEXT("Graze"), {1300,620,-15}, 1.25f},
    };
    for(const auto& Spec : FaunaSpecs)
    {
        const FString Path = FString::Printf(TEXT("/Game/Job/%s.%s"), Spec.Name, Spec.Name);
        auto* Animal = Uz::PlaceRigged(GetWorld(),*Path,Spec.Name,Spec.Clip,Spec.Pos,FVector(Spec.Scale));
        Fauna.Add(Spec.Name, Animal);
    }

    // Spawn Uz architectural & scenic props (Corral, Altar, Arado, CasaBanquete, CasaRuina, Cenizas, PuertaCiudad, Mina, SaucesCana, TelarAlfar)
    struct FPropSpec { const TCHAR* Name; FVector Pos; };
    const FPropSpec PropSpecs[] = {
        {TEXT("Corral"), {680,-620,0}},
        {TEXT("Altar"), {260,280,0}},
        {TEXT("Arado"), {1060,560,0}},
        {TEXT("CasaBanquete"), {1520,720,0}},
        {TEXT("CasaRuina"), {1520,720,0}},
        {TEXT("Cenizas"), {420,40,0}},
        {TEXT("PuertaCiudad"), {1560,0,0}},
        {TEXT("Mina"), {1140,-320,0}},
        {TEXT("SaucesCana"), {820,820,-12}},
        {TEXT("TelarAlfar"), {780,-230,0}},
    };
    for(const auto& PSpec : PropSpecs)
    {
        const FString Path = FString::Printf(TEXT("/Game/Job/Escenarios_%s.Escenarios_%s"), PSpec.Name, PSpec.Name);
        auto* Prop = Uz::Place(GetWorld(),*Path,PSpec.Pos,FVector(1));
        ScenicProps.Add(PSpec.Name, Prop);
    }

    Glory->SetActorHiddenInGame(true);
    Glory->SetActorRotation(FRotator(0,180,0));
    Sea = Uz::Place(GetWorld(),TEXT("/Engine/BasicShapes/Cube.Cube"),{1200,2100,-88},{95,30,1});
    Sign = Uz::Place(GetWorld(),TEXT("/Engine/BasicShapes/Sphere.Sphere"),Uz::Point(0),FVector(.25));
}

void AUzWalker::SetJobClip(UAnimSequence* Clip)
{
    if(Clip && Clip != ActiveAnim && Body)
    {
        ActiveAnim = Clip;
        Body->PlayAnimation(Clip, true);
    }
}

bool AUzWalker::Near() const
{
    return FVector::Dist2D(GetActorLocation(),Uz::Point(Mission.Step)) < 150;
}

void AUzWalker::Tick(float Delta)
{
    Super::Tick(Delta);
    auto* PC = Cast<APlayerController>(GetController());
    if(!PC || !Sign) return;
    const auto& Step = Mission.Step;
    const auto& Film = Mission.Film;
    Sea->SetActorLocation(FVector(1200,2100,-88+10*FMath::Sin(GetWorld()->GetTimeSeconds())));
    if(PC->WasInputKeyJustPressed(EKeys::T)) Captions = !Captions;
    if(Step >= Uz::Count) return;
    Elapsed += Delta;
    const auto& Chapter = Uz::Lines[Step];
    const bool Finished = Film && Elapsed >= Uz::Cues[Chapter.Start+Chapter.Size-1].End+.3f;
    const bool Changed = (Finished || PC->WasInputKeyJustPressed(EKeys::E)) && Mission.Advance(Near());
    if(Changed)
    {
        if(!Film)
        {
            Voice->Stop();
            if(!Film && Step<Uz::Count && FJobMission::Station(Step)==0)
            {
                SetActorLocation(FVector(-400,0,96));
            }
        }
        else
        {
            CueIndex = Chapter.Start;
            const FString Path = FString::Printf(TEXT("/Game/Job/Line%d.Line%d"),Step,Step);
            Voice->SetSound(LoadObject<USoundWave>(nullptr,*Path));
            Voice->Play();
        }
        Elapsed = 0;
        Sign->SetActorLocation(Uz::Point(Step));
        Sign->SetActorHiddenInGame(Film || Step==Uz::Count);
    }
    const auto& Cue = Uz::Cues[CueIndex];
    if(!Film && Step<Uz::Count)
    {
        float X,Y;
        PC->GetInputMouseDelta(X,Y);
        PC->AddYawInput(X);
        PC->AddPitchInput(-Y);
        const bool Sprinting = PC->IsInputKeyDown(EKeys::LeftShift) || PC->IsInputKeyDown(EKeys::RightShift);
        if(auto* Move = GetCharacterMovement())
        {
            Move->MaxWalkSpeed = Sprinting ? 520.f : 280.f;
        }
        AddMovementInput(GetActorForwardVector(),int(PC->IsInputKeyDown(EKeys::W))-int(PC->IsInputKeyDown(EKeys::S)));
        AddMovementInput(GetActorRightVector(),int(PC->IsInputKeyDown(EKeys::D))-int(PC->IsInputKeyDown(EKeys::A)));
        if(PC->WasInputKeyJustPressed(EKeys::SpaceBar)) Jump();
        if(PC->WasInputKeyJustReleased(EKeys::SpaceBar)) StopJumping();
        if(PC->WasInputKeyJustPressed(EKeys::V)) First = !First;
        if(GetActorLocation().Z < -200) SetActorLocation(Uz::Point(Step));

        const float Speed2D = GetVelocity().Size2D();
        if(GetCharacterMovement() && GetCharacterMovement()->IsFalling())
        {
            SetJobClip(JumpAnim ? JumpAnim : WalkAnim);
        }
        else if(Speed2D > 350.f)
        {
            SetJobClip(RunAnim ? RunAnim : WalkAnim);
        }
        else if(Speed2D > 15.f)
        {
            SetJobClip(WalkAnim);
        }
        else
        {
            SetJobClip(IdleAnim);
        }
    }
    else
    {
        const bool Worship = (Step==0 && Cue.Verse>=20) || (Step==41 && Cue.Verse<=6);
        const bool Mourning = Step==1 || Step==2 || Step==5 || Step==6 || Step==9 ||
                              Step==15 || Step==16 || Step==18 || Step==29;
        const bool JobSpeaking = FString(Cue.Speaker)==TEXT("Job");
        if(Worship && WorshipAnim) SetJobClip(WorshipAnim);
        else if(JobSpeaking && SpeakAnim) SetJobClip(SpeakAnim);
        else if(Mourning && LamentAnim) SetJobClip(LamentAnim);
        else SetJobClip(ContemplateAnim);
    }
    if(Film)
    {
        while(CueIndex+1<Chapter.Start+Chapter.Size && Uz::Cues[CueIndex+1].Start<=Elapsed) ++CueIndex;
        const auto& ActiveCue = Uz::Cues[CueIndex];
        Shot = Mission.Shot(ActiveCue.Verse,FString(ActiveCue.Speaker)==TEXT("Dios"));
    }

    // Chapter/verse-reactive visibility for Uz estate, corral, ruins & wild creatures
    const int32 Chap = Step + 1;
    const bool Estate = Chap==1 || Chap==42;
    auto ShowProp = [&](const TCHAR* Key, bool bShow) {
        if(auto* P = ScenicProps.FindRef(Key)) P->SetActorHiddenInGame(!bShow);
    };
    ShowProp(TEXT("Corral"), Estate || Chap==29);
    ShowProp(TEXT("Altar"), (Chap==1 && Cue.Verse<=5) || (Chap==42 && Cue.Verse>=7));
    ShowProp(TEXT("Arado"), (Chap==1 && Cue.Verse<=15) || Chap==39 || Chap==42);
    ShowProp(TEXT("CasaBanquete"), (Chap==1 && Cue.Verse<=18) || Chap==21 || (Chap==42 && Cue.Verse>=10));
    ShowProp(TEXT("CasaRuina"), (Chap==1 && Cue.Verse>=19) || Chap==2);
    ShowProp(TEXT("Cenizas"), Chap>=2 && Chap<=37 && Chap!=28 && Chap!=29);
    ShowProp(TEXT("PuertaCiudad"), Chap==29);
    ShowProp(TEXT("Mina"), Chap==28);
    ShowProp(TEXT("SaucesCana"), Chap==1 || Chap==8 || Chap==14 || Chap==40 || Chap==42);
    ShowProp(TEXT("TelarAlfar"), Chap==7 || Chap==10);

    auto ShowAnimal = [&](const TCHAR* Key, bool bShow) {
        if(auto* A = Fauna.FindRef(Key)) A->SetActorHiddenInGame(!bShow);
    };
    ShowAnimal(TEXT("Oveja"), (Chap==1 && Cue.Verse<=16) || Chap==12 || Chap==42);
    ShowAnimal(TEXT("Camello"), (Chap==1 && (Cue.Verse<=5 || Cue.Verse==17)) || Chap==6 || Chap==42);
    ShowAnimal(TEXT("Buey"), (Chap==1 && Cue.Verse<=15) || (Chap==39 && Cue.Verse>=12 && Cue.Verse<=15) || Chap==42);
    ShowAnimal(TEXT("Asna"), (Chap==1 && Cue.Verse<=15) || (Chap==39 && Cue.Verse>=8 && Cue.Verse<=11) || Chap==42);
    ShowAnimal(TEXT("Leon"), Chap==4 || (Chap==28 && Cue.Verse==8) || (Chap==39 && Cue.Verse<=2));
    ShowAnimal(TEXT("Cuervo"), Chap==38 || (Chap==39 && Cue.Verse==3));
    ShowAnimal(TEXT("Avestruz"), Chap==39 && Cue.Verse>=16 && Cue.Verse<=21);
    ShowAnimal(TEXT("Caballo"), Chap==39 && Cue.Verse>=22 && Cue.Verse<=28);
    ShowAnimal(TEXT("Aguila"), Chap==9 || (Chap==28 && Cue.Verse==7) || (Chap==39 && Cue.Verse>=29));
    ShowAnimal(TEXT("Behemot"), Chap==40 && Cue.Verse>=10);

    for(auto& Pair : Speakers)
    {
        const bool Visible = Film && Pair.Key==Uz::Cues[CueIndex].Speaker;
        Pair.Value->SetActorHiddenInGame(!Visible);
        if(Visible)
        {
            Pair.Value->SetActorLocation(GetActorLocation()+FVector(0,125,-88));
            Pair.Value->SetActorRotation(FRotator(0,-36,0));
        }
    }
    Glory->SetActorHiddenInGame(!Film || Shot!=0);
    Body->SetVisibility(Film ? Shot==5 : !First);
}

void AUzWalker::CalcCamera(float Delta,FMinimalViewInfo& Out)
{
    const auto Step = Mission.Step;
    const auto Film = Mission.Film;
    Out.Rotation = GetControlRotation();
    Out.Location = GetActorLocation()+FVector(0,0,76)-Out.Rotation.Vector()*(First?0:330);
    Out.FOV = 70.f;
    if(!Film || Step>=Uz::Count) return;
    const FVector Eyes[] = {{-100,150,300},{200,-240,350},{800,550,125},
                            {1200,0,160},{1350,130,105},GetActorLocation()+FVector(235,60,65)};
    const FVector Targets[] = {{700,0,490},{500,-700,30},{1100,1700,-35},
                               {3200,600,450},{1600,-150,95},GetActorLocation()+FVector(0,0,65)};

    Out.Location = FMath::Lerp(Eyes[Shot],Targets[Shot],.22*FMath::Min(Elapsed/8.f,1.f));
    Out.Rotation = (Targets[Shot]-Out.Location).Rotation();
}

void AUzHUD::DrawHUD()
{
    Super::DrawHUD();
    auto* Job = Cast<AUzWalker>(PlayerOwner->GetPawn());
    if(!Job || !Canvas) return;
    const float Width = Canvas->SizeX;
    DrawRect(FLinearColor::Black,20,20,340,78);
    DrawRect(FLinearColor::Yellow,30,82,320.f*Job->Mission.Step/Uz::Count,5);
    if(Job->Mission.Step>=Uz::Count)
    {
        DrawText(TEXT("Fin del libro de Job"),FLinearColor::White,30,32);
        return;
    }
    const auto& Line = Uz::Lines[Job->Mission.Step];
    DrawText(FString(Line.Ref)+TEXT(" · ")+Line.Title,FLinearColor::White,30,28);
    DrawText(Job->Mission.Film?TEXT("E · Omitir capítulo   T · Subtítulos"):
             Job->Near()?TEXT("E · Contemplar"):TEXT("WASD · Avanzar   Mayús · Correr   V · Cámara   Espacio · Saltar"),
             FLinearColor::White,30,55);
    if(Job->Mission.Film && Job->Captions)
    {
        const auto& Cue = Uz::Cues[Job->CueIndex];
        const FString Caption = FString::Printf(TEXT("%d · %s · %s"), Cue.Verse,Cue.Speaker,Cue.Words);
        TArray<FString> Words, Rows;
        Caption.ParseIntoArrayWS(Words);
        FString Row;
        for(const auto& Word : Words)
        {
            const FString Candidate = Row.IsEmpty() ? Word : Row + TEXT(" ") + Word;
            float W,H;
            GetTextSize(Candidate,W,H,nullptr,1.3f);
            if(W > Width-60 && !Row.IsEmpty())
            {
                Rows.Add(Row);
                Row = Word;
            }
            else Row = Candidate;
        }
        Rows.Add(Row);
        float Y = Canvas->SizeY-35-24*Rows.Num();
        DrawRect(FLinearColor::Black,10,Y-10,Width-20,24*Rows.Num()+20);
        for(const auto& TextRow : Rows)
        {
            DrawText(TextRow,FLinearColor::White,30,Y,nullptr,1.3f);
            Y += 24;
        }
    }
}
