package com.campuscare.repository;

import com.campuscare.domain.RefreshTokenEntity;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RefreshTokenRepository extends JpaRepository<RefreshTokenEntity, String> {

  /** Pessimistic lock makes concurrent refresh attempts with the same token serialize safely. */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select t from RefreshTokenEntity t where t.tokenHash = :hash")
  Optional<RefreshTokenEntity> findByTokenHashForUpdate(@Param("hash") String hash);

  @Modifying
  @Query(
      "update RefreshTokenEntity t set t.revoked = true, t.revokedReason = 'REUSE_DETECTED' where"
          + " t.familyId = :familyId and t.revoked = false")
  int revokeFamily(@Param("familyId") String familyId);
}
