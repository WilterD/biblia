#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/Character.h"
#include "GameFramework/HUD.h"
#include "JobMission.h"
#include "UzMode.generated.h"

UCLASS()
class AUzMode : public AGameModeBase
{
    GENERATED_BODY()
public:
    AUzMode();
    virtual void InitGame(const FString& Map, const FString& Options, FString& Error) override;
};

UCLASS()
class AUzWalker : public ACharacter
{
    GENERATED_BODY()
public:
    AUzWalker();
    virtual void BeginPlay() override;
    virtual void Tick(float Delta) override;
    virtual void CalcCamera(float Delta, FMinimalViewInfo& Out) override;
    bool Near() const;
    FJobMission Mission;
    bool Captions = true;
    int32 CueIndex = 0;
    int32 Shot = 5;
private:
    void SetJobClip(class UAnimSequence* Clip);
    bool First = false;
    float Elapsed = 0;
    UPROPERTY() TObjectPtr<class USkeletalMeshComponent> Body;
    UPROPERTY() TObjectPtr<class UAudioComponent> Voice;
    UPROPERTY() TObjectPtr<class AStaticMeshActor> Sign;
    UPROPERTY() TObjectPtr<class ASkeletalMeshActor> Glory;
    UPROPERTY() TMap<FString, TObjectPtr<class ASkeletalMeshActor>> Speakers;
    UPROPERTY() TMap<FString, TObjectPtr<class ASkeletalMeshActor>> Fauna;
    UPROPERTY() TMap<FString, TObjectPtr<class AStaticMeshActor>> ScenicProps;
    UPROPERTY() TObjectPtr<class AStaticMeshActor> Sea;
    UPROPERTY() TObjectPtr<class UAnimSequence> IdleAnim;
    UPROPERTY() TObjectPtr<class UAnimSequence> WalkAnim;
    UPROPERTY() TObjectPtr<class UAnimSequence> RunAnim;
    UPROPERTY() TObjectPtr<class UAnimSequence> JumpAnim;
    UPROPERTY() TObjectPtr<class UAnimSequence> ContemplateAnim;
    UPROPERTY() TObjectPtr<class UAnimSequence> LamentAnim;
    UPROPERTY() TObjectPtr<class UAnimSequence> SpeakAnim;
    UPROPERTY() TObjectPtr<class UAnimSequence> WorshipAnim;
    UPROPERTY() TObjectPtr<class UAnimSequence> ActiveAnim;
};

UCLASS()
class AUzHUD : public AHUD
{
    GENERATED_BODY()
public:
    virtual void DrawHUD() override;
};
